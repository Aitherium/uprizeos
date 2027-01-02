'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS v7 — 100% Pure, Zero-Aitherium Spatial AI Operating System

   • Exact 1:1 Waybar top bar parity (`▲ uprizeos`, Files/Terminal/Browser
     quick icons, numbered workspaces `1 2 3 4 +`, `Workspace/Zen/Power`,
     live open window tabs, `Sun 13 Dec  00:00` clock, Voice/Agents/System/UP)
   • 100% Native UprizeOS OS Basic Windows (Browser, Terminal, Files,
     Settings) — ZERO legacy vendor window manager or vendor apps
   • 100% Native UprizeOS Copilot Side Rail (A2UI + MCP-to-UI + AG-UI) —
     ZERO legacy vendor sidepanel iframe
   • Real Browser Voice (`Alt+V`) + `<15ms` Shell Command Router + Dynamic
     AI-Generated Floating Windows (`POST /api/uprize/generate-ui`) whose
     buttons project live onto `F1–F10` in the 2-Axis Adaptive Action Bar
   • Blazing 524K–1M GPU Particle Swarm + Clean Functional Agents Working
     BeadSpace + Interactive 3D Planet Earth Globe + 3D Rolodex + 2-Tier Radial
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import {
  isPageHidden,
  scheduleVisibilityAwareInterval,
  shallowEqualRecords,
} from '@/lib/perf-budget'
import {
  AppWindow,
  ArrowLeft,
  Compass,
  CornerDownLeft,
  Download,
  Globe2,
  Layers,
  Loader2,
  Mic,
  PanelLeft,
  PanelRight,
  Plug,
  Rocket,
  Server,
  Sparkles,
  Terminal,
  Users,
  X,
} from 'lucide-react'
import type { OSAppProps } from '../app-registry'
import { useRolodex, type RolodexDeck, type RolodexItem } from '../rolodex-store'
import {
  clampExistingWindowRect,
  clampWindowResizeRect,
  computeBoundedWindowRect,
  computeRestoredFloatingRect,
  computeSnapZoneRect,
  computeWorkspaceChromeInsets,
  cycleWindowFocusOrder,
  detectWindowSnapZone,
  orderWindowsForSwitcher,
  scaleWindowRectByFactor,
  shouldDefaultWindowMaximized,
  WINDOW_SNAP_ZONE_LABELS,
  type SwitchableWindowItem,
  type WindowSnapZone,
} from '../../../lib/window-geometry'
import {
  getRegisteredGestureDismissCount,
  pickTopShellOverlay,
  resolveGestureWindowPlan,
  tryDismissTopGestureOverlay,
  type GesturePlanDecision,
  type UprizeGestureDetail,
} from '../../../lib/uprize-gestures'
import {
  normalizeOsEditionId,
  type OsEditionId,
  type TierEntitlementNotice,
} from '../../../lib/os-editions'
import { fetchOpenawWfpApps, setOpenawContext, type DeployedProjectEntry } from '../../uprize/openaw-cloud-bridge'
import {
  ACTIVITY_DECK_LABELS,
  ACTIVITY_DECK_MODES,
  ACTIVITY_VERBS,
  FAIRIES_CLUSTER_VERBS,
  FAIRIES_ORBIT_GEOMETRY,
  UPRIZE_BUSINESS_VERBS,
  computeOrbitCoords,
  walkActivityPath,
  type ActivityDeckMode,
  type ActivityNode,
  type ActivityTask,
  type ActivityVerb,
} from '@/lib/activity-rings'
import type { ActionMessage, ErrorMessage } from '@/lib/a2ui/protocol'
import type {
  AetherSceneId,
  ParticleDensity,
  SwarmHubInput,
} from '../../uprize/aether-particle-field'
import {
  ACTION_BAR_LANES,
  AdaptiveActionBar,
  computeNextActionBarLane,
  type ActionBarLane,
  type AdaptiveSlot,
  type TaskbarWindowChip,
} from '../../uprize/adaptive-action-bar'
import {
  OFFLINE_AWDIVE_STATUS,
  UPRIZE_AWDIVE_BRIDGE_MARKER,
  probeAwdiveStatus,
  sendAwdiveAction,
  type AwdiveLiveStatus,
} from '../../uprize/awdive-bridge'
import {
  CURATED_THEME_PALETTES,
  fetchLocalTelemetry,
  invokeNativeSpatial,
  isDesktopHostOrigin,
  isNativeSpatialDesktop,
  normalizeThemePalette,
  postLocalDriveAction,
  subscribeNativeAppearance,
  subscribeNativeGesture,
  subscribeNativeOsState,
  subscribeNativeScene,
  subscribeNativeTier,
  subscribeNativeVisibility,
  switchNativeAppearance,
  switchNativeStage,
  type NativeDriveState,
  type NativeOsState,
  type ProgressionStageId,
  type ThemePaletteId,
} from '../../uprize/native-bridge'
import type { SpatialRolodexDeckFilter } from '../../uprize/spatial-rolodex'
import type { StoreTab } from '../../uprize/extension-store-drawer'
import type { BrainDrawerTab } from '../../uprize/aither-cortana-brain-drawer'
import {
  delegateA2aTask,
  fetchNativeAppsCatalog,
  getEdgeWorkerTelemetry,
  getHydraOpsBrief,
  getQuotaUsage,
  getStaticNativeAppsCatalog,
  handoffA2aTask,
  invokeMcpUiTool,
  isPlatformBridgeAvailable,
  launchNativeApp,
  listBackends,
  platformFetch,
  sendA2aTaskEvent,
  type A2aSpawnWindowSpec,
  type BackendsSnapshot,
  type NativeAppCatalogItem,
  type PlatformTierId,
} from '../../uprize/platform-bridge'
import type {
  FairiesPlatformChildWindowTarget,
  FairiesPlatformTab,
} from '../../uprize/fairies-research-software-window'
import {
  createInitialContextEnvelope,
  updateContextEnvelope,
  type AitherContextEnvelopeV1,
  type ContextUpdateEvent,
} from '@/lib/context-envelope'
import { applyOsControlWithReadBack } from '@/lib/os-control'
import {
  formatQuotaPillLabel,
  getUnifiedQuotaSnapshot,
  type UnifiedQuotaSnapshot,
} from '@/lib/quota-telemetry'
import {
  canReachLocalXrHub,
  fetchLocalXrStatus,
  sendLocalXrGesture,
  setLocalXrDisplayMode,
  type XrHostStatus,
} from '../../uprize/xr-bridge'
import type { XrHudTab } from '../../uprize/xr-spatial-hud'
import {
  DEFAULT_XR_OPTICS,
  classifyMultiSwipe,
  detectXrLaunchHint,
  loadXrOpticsConfig,
  saveXrOpticsConfig,
  type XrBackdropMode,
  type XrOpticsConfig,
} from '@/lib/xr-gestures'
import type { RadialPrimaryWedge } from '../../uprize/radial-quick-menu'
import type { AgentWorkSummary } from '../../uprize/agent-work-beadspace'
import type { EarthOsintHeadline } from '../../uprize/shadowbroker-earth-globe'
import type { NeuralDeepLink, NeuralNode } from '../../uprize/neuralnet-engine'
import {
  WaybarTopBar,
  type UprizeShellMode,
  type UprizeWorkspaceId,
  type WaybarPulseStatus,
  type WaybarWindowTab,
} from '../../uprize/waybar-top-bar'
import {
  BasicWindowFrame,
  UprizeBasicWindowHost,
  type BasicOsWindow,
  type BasicWindowId,
} from '../../uprize/uprize-basic-windows'
import {
  createDefaultAdaptiveBarState,
  loadAdaptiveBarState,
  rankAdaptiveCatalog,
  recordAdaptiveUsage,
  resetAdaptiveLearned,
  setAdaptiveBarEnabled,
  toggleAdaptivePin,
  type AdaptiveBarStoreState,
  type AdaptiveTierKey,
} from '../../uprize/adaptive-bar-store'
import type { DynamicAiAction, DynamicAiWindow } from '../../uprize/dynamic-ai-windows'
import type { OnboardingTab } from '../../uprize/uprize-onboarding'
import type { ServerManagerLaunchCommand } from '../../uprize/server-manager-window'
import type { A2aMcpStudioLaunchCommand } from '../../uprize/a2a-mcp-studio-window'
import type { ConnectWorkspaceTab } from '../../uprize/connect-workspace-window'
import type { OccupySaasLaunchCommand, OccupySaasTab } from '../../uprize/occupysaas-suite-window'
import { agUiBus } from '../../uprize/ag-ui-bus'
import {
  AitherVoiceFallbackController,
  BrowserVoiceController,
  isBrowserVoiceSupported,
  parseShellCommand,
  speakReplyWithFallback,
  speakShortReply,
} from '../../uprize/voice-command-engine'
import {
  UPRIZE_BASIC_APPS,
  mergeCleanRolodexItems,
  resolveBasicAppUrl,
  sanitizeVerbForUprize,
  stripVendorCopy,
} from '../../uprize/uprize-basics'
import {
  buildClientA2aDelegatePreview,
  buildClientA2aTaskEventPreview,
  buildClientMcpUiInvokePreview,
  evaluateMcpInvokeGate,
  getStaticHydraOpsBrief,
  isStaticOnlyHost,
  requestUprizeGenerateUi,
  resolveHydraSceneRoute,
} from '../../uprize/static-client-fallback'
import { useLocalNodeOptIn } from '@/lib/local-node-optin'

// ── Code-Split Closed-By-Default Heavy Windows, Overlays & WebGL Surfaces ──
const HomeOsOpenAwSurface = dynamic(
  () => import('../../uprize/homeos-openaw-surface').then((m) => m.HomeOsOpenAwSurface),
  { ssr: false },
)
const HearthWebEmbed = dynamic(
  () => import('../../uprize/hearth-web-embed').then((m) => m.HearthWebEmbed),
  { ssr: false },
)
const AetherParticleField = dynamic(
  () => import('../../uprize/aether-particle-field').then((m) => m.AetherParticleField),
  { ssr: false },
)
const SpatialRolodex = dynamic(
  () => import('../../uprize/spatial-rolodex').then((m) => m.SpatialRolodex),
  { ssr: false },
)
const SpatialCopilotDrawer = dynamic(
  () => import('../../uprize/spatial-copilot-drawer').then((m) => m.SpatialCopilotDrawer),
  { ssr: false },
)
const ExtensionStoreDrawer = dynamic(
  () => import('../../uprize/extension-store-drawer').then((m) => m.ExtensionStoreDrawer),
  { ssr: false },
)
const AitherBrainDrawer = dynamic(
  () => import('../../uprize/aither-cortana-brain-drawer').then((m) => m.AitherBrainDrawer),
  { ssr: false },
)
const McpUiProjectorCard = dynamic(
  () => import('../../a2ui/a2ui-block').then((m) => m.McpUiProjectorCard),
  { ssr: false },
)
const XrSpatialHud = dynamic(
  () => import('../../uprize/xr-spatial-hud').then((m) => m.XrSpatialHud),
  { ssr: false },
)
const RadialQuickMenu = dynamic(
  () => import('../../uprize/radial-quick-menu').then((m) => m.RadialQuickMenu),
  { ssr: false },
)
const SuperAltChordHud = dynamic(
  () => import('../../uprize/radial-quick-menu').then((m) => m.SuperAltChordHud),
  { ssr: false },
)
const AgentWorkBeadspace = dynamic(
  () => import('../../uprize/agent-work-beadspace').then((m) => m.AgentWorkBeadspace),
  { ssr: false },
)
const ShadowBrokerEarthGlobe = dynamic(
  () => import('../../uprize/shadowbroker-earth-globe').then((m) => m.ShadowBrokerEarthGlobe),
  { ssr: false },
)
const NeuralNetUniverseCanvas = dynamic(
  () => import('../../uprize/neuralnet-universe-canvas').then((m) => m.NeuralNetUniverseCanvas),
  { ssr: false },
)
const DynamicAiWindowHost = dynamic(
  () => import('../../uprize/dynamic-ai-windows').then((m) => m.DynamicAiWindowHost),
  { ssr: false },
)
const UprizeOnboardingModal = dynamic(
  () => import('../../uprize/uprize-onboarding').then((m) => m.UprizeOnboardingModal),
  { ssr: false },
)
const ServerOobeModal = dynamic(
  () => import('../../uprize/server-oobe-modal').then((m) => m.ServerOobeModal),
  { ssr: false },
)
const OsEditionUpgradeModal = dynamic(
  () => import('../../uprize/os-edition-upgrade-modal').then((m) => m.OsEditionUpgradeModal),
  { ssr: false },
)
const OccupySaasSuiteWindow = dynamic(
  () => import('../../uprize/occupysaas-suite-window').then((m) => m.OccupySaasSuiteWindow),
  { ssr: false },
)
const HydraDeskRail = dynamic(
  () => import('../../uprize/hydra-desk-rail').then((m) => m.HydraDeskRail),
  { ssr: false },
)

const PARTICLE_SCENES: readonly { id: AetherSceneId; name: string; subtitle: string }[] = [
  { id: 0, name: 'Galaxy', subtitle: '5-arm spiral swarm nebula' },
  { id: 1, name: 'Iris', subtitle: '1,800-fibre optical lattice' },
  { id: 2, name: 'Swarm Flock', subtitle: '3D agent murmuration streams' },
  { id: 3, name: 'Metropolis', subtitle: '3D grid towers & data lanes' },
  { id: 4, name: 'Mercury', subtitle: 'Domain-warped liquid core' },
  { id: 5, name: 'Resonance', subtitle: '80 BPM harmonic pulse rings' },
]

const VERB_TO_PARTICLE_SCENE: Record<string, AetherSceneId> = {
  watch: 0,
  locate: 0,
  research: 1,
  read: 1,
  social: 2,
  fix: 2,
  news: 3,
  finance: 3,
  shop: 3,
  create: 4,
  listen: 5,
}

const HYDRA_DESK_FKEY_SLOTS: readonly {
  key: string
  id: string
  icon: string
  label: string
  hint: string
  accent: string
  highlight?: boolean
}[] = [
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

function normalizeAgentRole(raw: string): string {
  return stripVendorCopy(raw || 'agent').toLowerCase().trim() || 'agent'
}

function recordsEqual<T extends object>(a: T, b: T): boolean {
  return shallowEqualRecords(
    a as unknown as Record<string, unknown>,
    b as unknown as Record<string, unknown>,
  )
}

export const UPRIZE_OS_NATIVE_APP_MARKER = 'UPRIZE_OS_DEMO_READY_V10'

const TASKS_STORAGE_KEY = 'uprizeos:tasks:v1'
const HISTORY_STORAGE_KEY = 'uprizeos:history:v1'
const WELCOME_DISMISSED_KEY = 'uprizeos:welcome-pill-dismissed:v1'
const SHELL_MODE_STORAGE_KEY = 'uprizeos:shell-mode:v1'
const ACTIVE_TIER_STORAGE_KEY = 'uprizeos:active-tier:v1'
const DARKGLASS_THEME_STORAGE_KEY = 'uprizeos:darkglass-theme:v1'
const ACCENT_HEX = '#38BDF8'
const SECONDARY_HEX = '#38BDF8'

type DarkglassPresetId =
  | 'aitherium-obsidian'
  | 'aitherium-dark-glass'
  | 'obsidian-blue'
  | 'fairies-frost'
  | 'midnight-violet'
  | 'emerald-noir'
  | 'hearth'
  | 'daylight'

const DARKGLASS_THEME_PRESETS: readonly {
  id: DarkglassPresetId
  label: string
  short: string
  swatch: string
  accent: string
  appearance: ThemePaletteId
  desc: string
}[] = [
  { id: 'aitherium-obsidian', label: 'Aitherium Obsidian', short: 'Obsidian', swatch: '#07080B', accent: '#38BDF8', appearance: 'aither', desc: 'True Obsidian + Electric Blue' },
  { id: 'aitherium-dark-glass', label: 'Dark Glass', short: 'Dark Glass', swatch: '#0C0E14', accent: '#38BDF8', appearance: 'aither', desc: 'Architectural frosted dark glass' },
  { id: 'obsidian-blue', label: 'Obsidian Blue', short: 'Obsidian Blue', swatch: '#0A0E18', accent: '#38BDF8', appearance: 'aither', desc: 'Deep sapphire obsidian slate' },
  { id: 'fairies-frost', label: 'Fairies Frost', short: 'Frost', swatch: '#0D1522', accent: '#7DD3FC', appearance: 'frost', desc: 'Arctic glacier glass + silver ice' },
  { id: 'midnight-violet', label: 'Midnight Violet', short: 'Violet', swatch: '#110B21', accent: '#A855F7', appearance: 'aither', desc: 'Deep violet obsidian + orchid accent' },
  { id: 'emerald-noir', label: 'Emerald Noir', short: 'Emerald', swatch: '#081713', accent: '#10B981', appearance: 'nixmas', desc: 'Pine obsidian + emerald hairline' },
  { id: 'hearth', label: 'Hearth Amber', short: 'Hearth', swatch: '#07080B', accent: '#F5A642', appearance: 'hearth', desc: 'True Obsidian + warm amber candlelight' },
  { id: 'daylight', label: 'Daylight', short: 'Daylight', swatch: '#F5F2EB', accent: '#0284C7', appearance: 'daylight', desc: 'Sunlit alabaster paper + crisp ink' },
]

function normalizeDarkglassPreset(raw: string | null | undefined): DarkglassPresetId {
  const s = String(raw || '').trim().toLowerCase()
  const match = DARKGLASS_THEME_PRESETS.find((p) => p.id === s)
  if (match) return match.id
  if (s === 'frost' || s === 'nordic') return 'fairies-frost'
  if (s === 'daylight' || s === 'light') return 'daylight'
  if (s === 'hearth' || s === 'warm') return 'hearth'
  if (s === 'emerald' || s === 'nixmas' || s === 'forest') return 'emerald-noir'
  if (s === 'violet' || s === 'purple') return 'midnight-violet'
  if (s === 'blue' || s === 'aither-dark') return 'obsidian-blue'
  return 'aitherium-obsidian'
}

const BASIC_TITLES: Record<BasicWindowId, string> = {
  browser: 'Browser',
  terminal: 'Terminal',
  files: 'Files',
  settings: 'Settings',
  openaw: 'OpenAW Commons · Ask, Feed & Spaces',
  zeroauthy: 'ZeroAuthy Identity',
  salescompel: 'SalesCompel CRM',
  proton: 'Proton Sovereign Suite',
  workos: 'AitherIdentity · Enterprise Identity & SSO',
  occupysaas: 'Occupy Hydra 10-Headed Business Suite',
  server_manager: 'Server Manager · UprizeOS Business Server',
  a2a_studio: 'A2A · MCP-to-UI · Hydra Ops Studio',
  platform_command: 'FAIRIES · Research & Software Platform',
  connect_workspace: 'Connect · Agents & MCP',
}

const BASIC_SIZES: Record<BasicWindowId, { w: number; h: number }> = {
  browser: { w: 820, h: 520 },
  terminal: { w: 660, h: 420 },
  files: { w: 740, h: 480 },
  settings: { w: 560, h: 460 },
  openaw: { w: 860, h: 560 },
  zeroauthy: { w: 700, h: 520 },
  salescompel: { w: 920, h: 560 },
  proton: { w: 880, h: 540 },
  workos: { w: 920, h: 560 },
  occupysaas: { w: 940, h: 580 },
  server_manager: { w: 920, h: 560 },
  a2a_studio: { w: 940, h: 580 },
  platform_command: { w: 1020, h: 640 },
  connect_workspace: { w: 920, h: 600 },
}

const NATIVE_BASIC_APPS: ReadonlySet<BasicWindowId> = new Set([
  'browser',
  'terminal',
  'files',
  'settings',
])

const DENSITY_STEPS: readonly { value: ParticleDensity; label: string }[] = [
  { value: 262144, label: '262K' },
  { value: 524288, label: '524K' },
  { value: 1048576, label: '1M' },
]

const ROLODEX_BAR_SUBDECKS: readonly { id: SpatialRolodexDeckFilter; label: string }[] = [
  { id: 'favorites', label: 'FAV' },
  { id: 'Create', label: 'CREATE' },
  { id: 'Ops', label: 'OPS' },
  { id: 'Custom', label: 'CUSTOM' },
]

interface ComputeSnapshot {
  agentsOnline: number
  llmInFlight: number
  computePct: number
  live: boolean
}

interface DispatchEntry {
  id: string
  scope: string
  text: string
  at: string
}

export interface UprizeOsAppProps extends Partial<OSAppProps> {
  standaloneShell?: boolean
}

function readStoredTasks(): ActivityTask[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(TASKS_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function readStoredHistory(): Record<string, number> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function formatWaybarClock(d: Date): string {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${dayNames[d.getDay()]} ${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]}  ${hh}:${mm}`
}

export function UprizeOsApp(_props: UprizeOsAppProps) {
  const {
    items: storedRolodexItems,
    syncState: rolodexSyncState,
    toggleFavorite: toggleRolodexFavorite,
    addItem: addRolodexItem,
    removeItem: removeRolodexItem,
  } = useRolodex(false)

  const rolodexItems = useMemo(() => {
    const base = mergeCleanRolodexItems(storedRolodexItems)
    const seen = new Set(base.map((it) => `${it.kind}:${it.target.toLowerCase()}`))
    const platformEntries: RolodexItem[] = [
      { id: 'up_ext_shop', title: 'Extensions & Shop', subtitle: 'Packs, skills, agents & hardware models', kind: 'app', target: 'extensions', deck: 'Ops', favorite: true, order: 90 },
      { id: 'up_aither_brain', title: 'Aither Brain', subtitle: 'Two-tier Personal ↔ Company memory', kind: 'app', target: 'brain', deck: 'Ops', favorite: true, order: 91 },
      { id: 'up_salescompel', title: 'SalesCompel CRM', subtitle: 'Sovereign deals pipeline & Salesforce import', kind: 'app', target: 'salescompel', deck: 'Ops', favorite: true, order: 92 },
      { id: 'up_zeroauthy', title: 'ZeroAuthy Identity', subtitle: 'Sovereign OIDC PKCE & discovery inspector', kind: 'app', target: 'zeroauthy', deck: 'Ops', favorite: false, order: 93 },
      { id: 'up_proton', title: 'Proton Sovereign Suite', subtitle: 'Mail, Bridge, Pass SoD, Drive Escrow, VPN & Lumo AI', kind: 'app', target: 'proton', deck: 'Ops', favorite: true, order: 94 },
      { id: 'up_workos', title: 'Enterprise Identity & Trust', subtitle: 'AitherIdentity · SSO, SCIM/awiam, RBAC/FGA, Vault & awdit SIEM', kind: 'app', target: 'workos', deck: 'Ops', favorite: true, order: 95 },
    ]
    const extras = platformEntries.filter((it) => !seen.has(`${it.kind}:${it.target.toLowerCase()}`))
    return [...base, ...extras]
  }, [storedRolodexItems])

  // Waybar & Workspace OS State (`1` Swarm, `2` Agents Working, `3` Earth, `4` Dynamic AI Apps)
  // UprizeOS keeps the FULL Spatial UI + 10-Headed Hydra Desk MINUS particles; switching to AitherOS activates Spatial UI WITH living 1M particles.
  const [workspace, setWorkspace] = useState<UprizeWorkspaceId>(1)
  const [activeOsTier, setActiveOsTier] = useState<'hearth' | 'aitheros' | 'uprizeos' | 'fairies'>('uprizeos')
  const [shellMode, setShellMode] = useState<UprizeShellMode>('hydra')
  const [shellModeHydrated, setShellModeHydrated] = useState(false)
  const isSpatialParticleTier = activeOsTier === 'fairies'
  const isPureBusinessUprize = activeOsTier === 'uprizeos'
  const [hydraRailOpen, setHydraRailOpen] = useState(false)
  const [deployedProjects, setDeployedProjects] = useState<DeployedProjectEntry[]>([])
  const showHydraRail = isPureBusinessUprize && shellMode !== 'zen' && workspace !== 2
  const orbitCx = isPureBusinessUprize ? 48 : FAIRIES_ORBIT_GEOMETRY.cx
  const orbitRx = isPureBusinessUprize ? 27.5 : FAIRIES_ORBIT_GEOMETRY.rx
  const orbitRy = isPureBusinessUprize ? 34 : FAIRIES_ORBIT_GEOMETRY.ry
  // Initialize to 'aither' / 'aitherium-obsidian' matching SSR so React hydration never mismatches (#418);
  // actual URL/localStorage/loopback DarkGlass theme hydrates immediately in mount useEffect below.
  const [appearance, setAppearance] = useState<ThemePaletteId>('aither')
  const [darkglassTheme, setDarkglassTheme] = useState<DarkglassPresetId>('aitherium-obsidian')
  const activeDarkglassPreset = useMemo(
    () => DARKGLASS_THEME_PRESETS.find((p) => p.id === darkglassTheme) ?? DARKGLASS_THEME_PRESETS[0],
    [darkglassTheme],
  )
  const effectiveAccentHex =
    darkglassTheme !== 'aitherium-obsidian'
      ? activeDarkglassPreset.accent
      : appearance === 'platinum'
        ? '#E4E8F0'
        : appearance === 'frost'
          ? '#7DD3FC'
          : appearance === 'hearth'
            ? '#F5A642'
            : appearance === 'obsidian'
              ? '#E8B04A'
              : appearance === 'nixmas'
                ? '#10B981'
                : appearance === 'daylight'
                  ? '#0284C7'
                  : '#38BDF8'
  const [hydraOrg, setHydraOrg] = useState<string>('openaw')
  const [fairiesContext, setFairiesContext] = useState<{ q?: string; specialist?: string; from?: string }>({})
  const [hydraBriefCounts, setHydraBriefCounts] = useState<{ t1: number; t2: number }>({ t1: 0, t2: 0 })
  const [staged, setStaged] = useState(false)
  const [fieldOnly, setFieldOnly] = useState(false)
  const [clockText, setClockText] = useState('')

  // Overlays
  const [rolodexOpen, setRolodexOpen] = useState(false)
  const [rolodexDeck, setRolodexDeck] = useState<SpatialRolodexDeckFilter>('favorites')
  const [copilotOpen, setCopilotOpen] = useState(false)
  const [extensionsOpen, setExtensionsOpen] = useState(false)
  const [extensionsTab, setExtensionsTab] = useState<StoreTab>('apps')
  const [backendSnap, setBackendSnap] = useState<BackendsSnapshot | null>(null)
  const [brainOpen, setBrainOpen] = useState(false)
  const [brainTab, setBrainTab] = useState<BrainDrawerTab>('memory')
  const [mcpUiOpen, setMcpUiOpen] = useState(false)
  const [xrOptics, setXrOptics] = useState<XrOpticsConfig>(DEFAULT_XR_OPTICS)
  const [xrHudOpen, setXrHudOpen] = useState(false)
  const [xrHudTab, setXrHudTab] = useState<XrHudTab>('pad')
  const [xrHostStatus, setXrHostStatus] = useState<XrHostStatus | null>(null)
  const xrGlassMode = xrOptics.enabled
  const xrConnected = Boolean(xrHostStatus?.hardware?.connected)
  const [radialOpen, setRadialOpen] = useState(false)
  const [earthExpanded, setEarthExpanded] = useState(false)
  const [altHeld, setAltHeld] = useState(false)
  const [onboardingOpen, setOnboardingOpen] = useState(false)
  const [onboardingTab, setOnboardingTab] = useState<OnboardingTab>('tour')
  const [serverOobeOpen, setServerOobeOpen] = useState(false)
  const [editionsOpen, setEditionsOpen] = useState(false)
  const [editionsFocusTier, setEditionsFocusTier] = useState<OsEditionId | null>(null)
  const [editionsEntitlementError, setEditionsEntitlementError] = useState<TierEntitlementNotice | null>(null)
  const [serverLaunchCmd, setServerLaunchCmd] = useState<ServerManagerLaunchCommand | null>(null)
  const [a2aLaunchCmd, setA2aLaunchCmd] = useState<A2aMcpStudioLaunchCommand | null>(null)
  const [occupySaasLaunchCmd, setOccupySaasLaunchCmd] = useState<OccupySaasLaunchCommand | null>(null)
  const [platformCommandTab, setPlatformCommandTab] = useState<FairiesPlatformTab>('software')
  const [connectWorkspaceTab, setConnectWorkspaceTab] = useState<ConnectWorkspaceTab>('aither_stack')
  const [nativeAppsCatalog, setNativeAppsCatalog] = useState<NativeAppCatalogItem[]>([])
  const [showWelcomePill, setShowWelcomePill] = useState(false)

  const applyXrDomAttrs = useCallback((cfg: XrOpticsConfig) => {
    if (typeof document === 'undefined') return
    const ds = document.documentElement.dataset
    if (cfg.enabled) {
      ds.xrGlass = 'true'
      ds.xrFovSafe = cfg.fovSafeMargin ? 'true' : 'false'
      ds.xrContrast = cfg.contrast
      ds.xrPinch = cfg.pinchTargets ? 'true' : 'false'
      ds.xrScale = String(cfg.scalePct)
    } else {
      delete ds.xrGlass
      delete ds.xrFovSafe
      delete ds.xrContrast
      delete ds.xrPinch
      delete ds.xrScale
    }
  }, [])

  const updateXrOptics = useCallback(
    (patch: Partial<XrOpticsConfig>) => {
      setXrOptics((prev) => {
        const next: XrOpticsConfig = { ...prev, ...patch }
        saveXrOpticsConfig(next)
        applyXrDomAttrs(next)
        if (patch.enabled !== undefined && patch.enabled !== prev.enabled) {
          void setLocalXrDisplayMode(next.enabled)
        }
        return next
      })
    },
    [applyXrDomAttrs],
  )

  useEffect(() => {
    try {
      if (window.localStorage.getItem(WELCOME_DISMISSED_KEY) !== '1') {
        setShowWelcomePill(true)
      }
    } catch {
      /* ignore */
    }
    if (isPlatformBridgeAvailable()) {
      void listBackends(false).then((r) => {
        if (r.ok && r.data) setBackendSnap(r.data)
      })
    }
    const stored = loadXrOpticsConfig()
    const hinted = detectXrLaunchHint()
    const initial: XrOpticsConfig = hinted ? { ...stored, enabled: true } : stored
    setXrOptics(initial)
    applyXrDomAttrs(initial)
    if (hinted) {
      saveXrOpticsConfig(initial)
    }
    void fetchLocalXrStatus(initial.remoteHostUrl, initial.remoteToken).then((st) => {
      if (!st) return
      setXrHostStatus(st)
      if (st.glasses_mode || st.hardware?.connected) {
        setXrOptics((cur) => {
          const next = { ...cur, enabled: true }
          saveXrOpticsConfig(next)
          applyXrDomAttrs(next)
          return next
        })
      }
    })
  }, [applyXrDomAttrs])

  const toggleXrGlassMode = useCallback(() => {
    updateXrOptics({ enabled: !xrOptics.enabled })
  }, [updateXrOptics, xrOptics.enabled])

  const openOnboarding = useCallback((tab: OnboardingTab = 'tour') => {
    setOnboardingTab(tab)
    setOnboardingOpen(true)
    setRolodexOpen(false)
    setRadialOpen(false)
    setEarthExpanded(false)
  }, [])

  const openEditionsModal = useCallback(
    (focusTier?: OsEditionId | string | null, entitlementError?: TierEntitlementNotice | null) => {
      setEditionsFocusTier(focusTier ? normalizeOsEditionId(focusTier) : null)
      setEditionsEntitlementError(entitlementError ?? null)
      setEditionsOpen(true)
      setRolodexOpen(false)
      setRadialOpen(false)
      setEarthExpanded(false)
    },
    [],
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const sp = new URLSearchParams(window.location.search)
    const upgradeParam = sp.get('upgrade')
    const editionsParam = sp.get('editions')
    if (upgradeParam) {
      setEditionsFocusTier(normalizeOsEditionId(upgradeParam))
      setEditionsOpen(true)
    } else if (editionsParam === '1' || editionsParam === 'true') {
      setEditionsOpen(true)
    }
  }, [])

  const dismissWelcomePill = useCallback(() => {
    setShowWelcomePill(false)
    try { window.localStorage.setItem(WELCOME_DISMISSED_KEY, '1') } catch { /* ignore */ }
  }, [])

  // Native UprizeOS Basic Windows + Dynamic AI Windows (100% pure, zero vendor WM)
  const [basicWindows, setBasicWindows] = useState<BasicOsWindow[]>([])
  const [childHydraWindows, setChildHydraWindows] = useState<
    Array<{
      key: string
      ownerTier?: 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'
      hydraTab: OccupySaasTab
      title: string
      minimized: boolean
      maximized: boolean
      x: number
      y: number
      w: number
      h: number
      z: number
    }>
  >([])
  const [aiWindows, setAiWindows] = useState<DynamicAiWindow[]>([])
  const [nativeOsState, setNativeOsState] = useState<NativeOsState | null>(null)
  const [activeWinRef, setActiveWinRef] = useState<{ kind: 'os' | 'ai' | 'hydra'; id: string } | null>(null)
  const [adaptiveBarState, setAdaptiveBarState] = useState<AdaptiveBarStoreState>(() => createDefaultAdaptiveBarState())
  const [adaptivePopoverOpen, setAdaptivePopoverOpen] = useState(false)
  useEffect(() => {
    setAdaptiveBarState(loadAdaptiveBarState())
  }, [])
  const trackAdaptiveUsage = useCallback(
    (itemId: string) => {
      setAdaptiveBarState((prev) => recordAdaptiveUsage(prev, activeOsTier as AdaptiveTierKey, hydraOrg, itemId))
    },
    [activeOsTier, hydraOrg],
  )
  const [generatingUi, setGeneratingUi] = useState(false)
  const nextZRef = useRef(30)

  // Live BeadSpace Agent Work state (vendor-neutral role handles)
  const [agentFilter, setAgentFilter] = useState<string | null>(null)
  const [workSummary, setWorkSummary] = useState<AgentWorkSummary>({
    totalBeads: 24,
    activeCount: 1,
    clusters: ['orchestrator', 'planner', 'builder', 'researcher', 'monitor', 'verifier', 'creator', 'analyst'],
    sources: {},
    live: false,
  })

  // 2-Axis Adaptive Action Bar state
  const [barLane, setBarLane] = useState<ActionBarLane>('ring')
  const [ringSubIdx, setRingSubIdx] = useState(0)
  const [windowSubIdx, setWindowSubIdx] = useState(0)
  const [agentsSubIdx, setAgentsSubIdx] = useState(0)
  const [enterpriseSubIdx, setEnterpriseSubIdx] = useState(0)
  const [xrSubIdx, setXrSubIdx] = useState(0)
  const [contextSubIdx, setContextSubIdx] = useState(0)
  const [rolodexSubIdx, setRolodexSubIdx] = useState(0)
  const [copilotSubIdx, setCopilotSubIdx] = useState(0)
  const [mcpHotbarActions, setMcpHotbarActions] = useState<
    Array<{ key?: string; label?: string; actionName?: string }>
  >([])

  // Bounded Context Envelope (aither.context.v1) + Unified Quota Telemetry (F5.3 / F8.1)
  const [contextEnvelope, setContextEnvelope] = useState<AitherContextEnvelopeV1>(() =>
    createInitialContextEnvelope({ os_tier: 'uprizeos', workspace_id: 1, active_verb: 'hydra10' }),
  )
  const contextEnvelopeRef = useRef<AitherContextEnvelopeV1>(contextEnvelope)
  const dispatchContextEvent = useCallback((ev: ContextUpdateEvent) => {
    setContextEnvelope((prev) => {
      const next = updateContextEnvelope(prev, ev)
      contextEnvelopeRef.current = next
      return next
    })
  }, [])
  const [quotaSnap, setQuotaSnap] = useState<UnifiedQuotaSnapshot>(() => getUnifiedQuotaSnapshot())
  const refreshQuotaState = useCallback(() => {
    setQuotaSnap(getUnifiedQuotaSnapshot())
    void getQuotaUsage().then((q) => setQuotaSnap(q))
  }, [])

  // Activity radial & live feeds (Tier-scoped: UprizeOS uses pure-business domains; FAIRIES uses Research & Software Platform + Cluster Fabric)
  const [consumerVerbs, setVerbs] = useState<readonly ActivityVerb[]>(() =>
    ACTIVITY_VERBS.map(sanitizeVerbForUprize),
  )
  const fairiesPlatformVerbs = useMemo<readonly ActivityVerb[]>(() => {
    const platformVerb: ActivityVerb = {
      id: 'platform',
      index: 0,
      keyHint: '1',
      label: 'Platform',
      sub: 'Research · Software · 62 Forge',
      icon: '✦',
      accent: '#F5A642',
      rolodexDecks: ['Ops', 'Create'],
      rolodexApps: [],
      children: [
        { id: 'fairies_neuralnet_universe', label: 'NeuralNet · Pulse', hint: 'AitherNet Universe · L0–L12 · Pulse', icon: '◎', kind: 'prompt', prompt: 'Open FAIRIES Full-Platform NeuralNet Universe & AitherPulse' },
        { id: 'fairies_cmd_software', label: 'Software Factory', hint: 'awsh · $0 Fusion · awrise · Harbor', icon: '⚡', kind: 'prompt', prompt: 'Open FAIRIES Software Factory command console' },
        { id: 'fairies_cmd_research', label: 'Research Engine', hint: 'Deep Research · Lyra · Math · JEPA', icon: '◈', kind: 'prompt', prompt: 'Open FAIRIES Automated Research Engine console' },
        { id: 'fairies_cmd_personas', label: '62 Forge Personas', hint: '11 Divisions · 10 Flagship Apps', icon: '✦', kind: 'prompt', prompt: 'Open 62 Forge Agent Personas & Flagship Studios roster' },
        { id: 'fairies_cmd_silicon', label: 'Silicon Fabric', hint: 'RTX 5090 · DGX Spark · MicroSec', icon: '⬡', kind: 'prompt', prompt: 'Open FAIRIES Silicon & Fleet Fabric telemetry console' },
        { id: 'fairies_swarm_beadspace', label: 'Swarms · BeadSpace', hint: 'Live multi-agent work universe', icon: '◈', kind: 'prompt', prompt: 'Open Live Agents Working BeadSpace graph' },
        { id: 'fairies_swarm_mcp', label: 'MCP-to-UI Studio', hint: '336 modules · 2,568 routed tools', icon: '▣', kind: 'prompt', prompt: 'Open A2A & MCP-to-UI Studio' },
        { id: 'fairies_earth_expand', label: 'Planet Earth OSINT', hint: 'Interactive 3D OSINT globe', icon: '◎', kind: 'prompt', prompt: 'Expand interactive 3D Planet Earth OSINT Explorer' },
        { id: 'fairies_a30_open', label: 'a30.sh A2A', hint: 'Live A2A cluster & MCP bridge', icon: '↗', kind: 'prompt', prompt: 'Open a30.sh live A2A Engine inside FAIRIES' },
      ],
    }
    const researchVerb: ActivityVerb = {
      id: 'research_engine',
      index: 7,
      keyHint: '8',
      label: 'Research',
      sub: 'Deep · Lyra · Math · JEPA',
      icon: '◈',
      accent: '#A78BFA',
      rolodexDecks: ['Ops', 'Create'],
      rolodexApps: [],
      children: [
        { id: 'fairies_cmd_research', label: 'Research Console', hint: 'Unified Deep Research + Brain', icon: '◈', kind: 'prompt', prompt: 'Open FAIRIES Research Engine' },
        { id: 'fairies_cmd_personas', label: 'Research Personas', hint: 'Lyra · Vera · Specialists', icon: '✦', kind: 'prompt', prompt: 'Browse 62 Forge Personas' },
        { id: 'fairies_swarm_mcp', label: 'MCP Search Tools', hint: '2-hop routed Exa & ArXiv tools', icon: '▣', kind: 'prompt', prompt: 'Open MCP-to-UI Studio' },
        { id: 'fairies_cmd_software', label: 'Harbor Benchmarks', hint: 'aitherbench & Math Swarm proofs', icon: '⚡', kind: 'prompt', prompt: 'Open FAIRIES Software Factory' },
        { id: 'fairies_a30_open', label: 'a30.sh A2A', hint: 'Cross-cluster A2A dispatch', icon: '↗', kind: 'prompt', prompt: 'Open a30.sh A2A' },
        { id: 'fairies_earth_expand', label: 'Planet Earth OSINT', hint: '3D geospatial intelligence', icon: '◎', kind: 'prompt', prompt: 'Expand Planet Earth OSINT' },
      ],
    }
    const reindexed = FAIRIES_CLUSTER_VERBS.map((v, i) => ({
      ...v,
      index: i + 1,
      keyHint: String(i + 2),
    }))
    return [platformVerb, ...reindexed, researchVerb]
  }, [])
  const verbs = useMemo(
    () => (activeOsTier === 'fairies' ? fairiesPlatformVerbs : isPureBusinessUprize ? UPRIZE_BUSINESS_VERBS : consumerVerbs),
    [activeOsTier, fairiesPlatformVerbs, isPureBusinessUprize, consumerVerbs],
  )
  const [liveExtras, setLiveExtras] = useState<Record<string, ActivityNode[]>>({})
  const [headlines, setHeadlines] = useState<EarthOsintHeadline[]>([])
  const [activeVerbId, setActiveVerbId] = useState<string>('hydra10')
  const [path, setPath] = useState<string[]>([])
  const [focusIdx, setFocusIdx] = useState(0)

  // Swarm GPU Engine state
  const [sceneId, setSceneId] = useState<AetherSceneId>(0)
  const [density, setDensity] = useState<ParticleDensity>(524288)
  const [pulseNonce, setPulseNonce] = useState(0)
  const [gpuStats, setGpuStats] = useState({ fps: 0, particles: 524288, webgl2: true })
  const lastGpuStatsAtRef = useRef(0)
  const handleGpuStats = useCallback((next: { fps: number; particles: number; webgl2: boolean }) => {
    if (isPageHidden()) return
    const now = Date.now()
    if (now - lastGpuStatsAtRef.current < 2000) return
    lastGpuStatsAtRef.current = now
    const rounded = {
      fps: Math.round(next.fps),
      particles: next.particles,
      webgl2: next.webgl2,
    }
    setGpuStats((prev) => (recordsEqual(prev, rounded) ? prev : rounded))
  }, [])

  // Clean Compute Telemetry
  const [compute, setCompute] = useState<ComputeSnapshot>({
    agentsOnline: 12,
    llmInFlight: 1,
    computePct: 48,
    live: false,
  })
  const [pulseVital, setPulseVital] = useState<WaybarPulseStatus>({
    painLevel: 'none',
    activePain: 0,
    live: false,
  })

  // Voice + Command Capsule + Tasks
  const [promptInput, setPromptInput] = useState('')
  const [composerMode, setComposerMode] = useState<'spatial' | 'drive' | 'guide'>('spatial')
  const [stageSwitching, setStageSwitching] = useState<ProgressionStageId | null>(null)
  const [driveWhisperNote, setDriveWhisperNote] = useState('')
  const [isNativeHost, setIsNativeHost] = useState(false)
  const [taskInput, setTaskInput] = useState('')
  const [showTaskBar, setShowTaskBar] = useState(false)
  const [tasks, setTasks] = useState<ActivityTask[]>(() => readStoredTasks())
  const [historyScores, setHistoryScores] = useState<Record<string, number>>(() => readStoredHistory())
  const [dispatches, setDispatches] = useState<DispatchEntry[]>([])
  const [voiceListening, setVoiceListening] = useState(false)
  const [voiceTranscript, setVoiceTranscript] = useState('')
  const [ttsEnabled, setTtsEnabled] = useState(false)

  useEffect(() => {
    try {
      if (window.localStorage.getItem('uprizeos.reduce_motion') === '1') {
        document.documentElement.dataset.reduceMotion = 'true'
      }
    } catch {
      /* ignore storage errors */
    }
  }, [])

  const promptRef = useRef<HTMLInputElement | null>(null)
  const taskRef = useRef<HTMLInputElement | null>(null)
  const voiceRef = useRef<BrowserVoiceController | null>(null)
  const aitherVoiceRef = useRef<AitherVoiceFallbackController | null>(null)

  const activeVerb = useMemo(
    () => verbs.find((v) => v.id === activeVerbId) ?? verbs[0],
    [verbs, activeVerbId],
  )
  const effectiveVerbAccent = activeVerb.id === 'hydra10' || activeVerb.accent === '#38BDF8' ? effectiveAccentHex : activeVerb.accent

  // Keep active verb aligned per active OS tier (FAIRIES leads with Platform Command / Silicon / Swarms / Research / Earth)
  useEffect(() => {
    setActiveVerbId((cur) => {
      if (verbs.some((v) => v.id === cur)) return cur
      return activeOsTier === 'fairies' ? 'platform' : isPureBusinessUprize ? 'hydra10' : 'watch'
    })
    setPath([])
    setFocusIdx(0)
  }, [activeOsTier, isPureBusinessUprize, verbs])

  // Populate native awnix apps filtered cleanly by activeOsTier (live on awnix0, honest static catalog on public web)
  useEffect(() => {
    let cancelled = false
    const loadNativeApps = async () => {
      if (isPlatformBridgeAvailable()) {
        const res = await fetchNativeAppsCatalog({ tier: activeOsTier })
        if (!cancelled && res.ok && Array.isArray(res.data?.apps)) {
          setNativeAppsCatalog(res.data.apps)
          return
        }
      }
      if (!cancelled) {
        const fallback = getStaticNativeAppsCatalog({ tier: activeOsTier })
        setNativeAppsCatalog(fallback.apps || [])
      }
    }
    void loadNativeApps()
    return () => {
      cancelled = true
    }
  }, [activeOsTier])

  // Strict per-OS-tier window isolation: a window opened in FAIRIES NEVER leaks into Work (UprizeOS) or vice versa!
  // Only reset workspace when the user actively switches tiers AFTER initial URL hydration (preserving ?ws=4 / ?open=neuralnet / ?specialist=swarms).
  const prevHydratedTierRef = useRef<string | null>(null)
  useEffect(() => {
    if (!shellModeHydrated) return
    if (prevHydratedTierRef.current !== null && prevHydratedTierRef.current !== activeOsTier) {
      setWorkspace(1)
      setEarthExpanded(false)
      setAdaptivePopoverOpen(false)
    }
    prevHydratedTierRef.current = activeOsTier
  }, [activeOsTier, shellModeHydrated])

  const tierBasicWindows = useMemo(
    () => basicWindows.filter((w) => (w.ownerTier ?? 'uprizeos') === activeOsTier),
    [basicWindows, activeOsTier],
  )
  const tierChildHydraWindows = useMemo(
    () => childHydraWindows.filter((w) => (w.ownerTier ?? 'uprizeos') === activeOsTier),
    [childHydraWindows, activeOsTier],
  )
  const tierAiWindows = useMemo(
    () => aiWindows.filter((w) => (w.ownerTier ?? 'uprizeos') === activeOsTier),
    [aiWindows, activeOsTier],
  )
  const visibleBasicWindows = useMemo(() => tierBasicWindows.filter((w) => !w.minimized), [tierBasicWindows])
  const visibleChildHydraWindows = useMemo(() => tierChildHydraWindows.filter((w) => !w.minimized), [tierChildHydraWindows])
  const visibleAiWindows = useMemo(() => tierAiWindows.filter((w) => !w.minimized), [tierAiWindows])

  const focusedBasicWindow = useMemo(() => {
    if (visibleBasicWindows.length === 0) return null
    if (activeWinRef?.kind === 'os') {
      const hit = visibleBasicWindows.find((w) => w.id === activeWinRef.id)
      if (hit) return hit
    }
    if (
      (activeWinRef?.kind === 'ai' && visibleAiWindows.some((w) => w.id === activeWinRef.id)) ||
      (activeWinRef?.kind === 'hydra' && visibleChildHydraWindows.some((w) => w.key === activeWinRef.id))
    ) {
      return null
    }
    return [...visibleBasicWindows].sort((a, b) => b.z - a.z)[0] ?? null
  }, [activeWinRef, visibleAiWindows, visibleBasicWindows, visibleChildHydraWindows])

  const focusedChildHydraWindow = useMemo(() => {
    if (visibleChildHydraWindows.length === 0) return null
    if (activeWinRef?.kind === 'hydra') {
      const hit = visibleChildHydraWindows.find((w) => w.key === activeWinRef.id)
      if (hit) return hit
    }
    if (
      (activeWinRef?.kind === 'os' && visibleBasicWindows.some((w) => w.id === activeWinRef.id)) ||
      (activeWinRef?.kind === 'ai' && visibleAiWindows.some((w) => w.id === activeWinRef.id))
    ) {
      return null
    }
    return [...visibleChildHydraWindows].sort((a, b) => b.z - a.z)[0] ?? null
  }, [activeWinRef, visibleAiWindows, visibleBasicWindows, visibleChildHydraWindows])

  const focusedAiWindow = useMemo(() => {
    if (visibleAiWindows.length === 0) return null
    if (activeWinRef?.kind === 'ai') {
      const hit = visibleAiWindows.find((w) => w.id === activeWinRef.id)
      if (hit) return hit
    }
    if (
      (activeWinRef?.kind === 'os' && visibleBasicWindows.some((w) => w.id === activeWinRef.id)) ||
      (activeWinRef?.kind === 'hydra' && visibleChildHydraWindows.some((w) => w.key === activeWinRef.id))
    ) {
      return null
    }
    return [...visibleAiWindows].sort((a, b) => b.z - a.z)[0] ?? null
  }, [activeWinRef, visibleAiWindows, visibleBasicWindows, visibleChildHydraWindows])

  const hasActiveWindow = Boolean(!staged && (focusedBasicWindow || focusedAiWindow || focusedChildHydraWindow))

  const waybarWindows = useMemo<WaybarWindowTab[]>(() => {
    const aiTabs: WaybarWindowTab[] = tierAiWindows.map((w) => ({
      id: w.id,
      title: w.title,
      kind: 'ai',
      focused: focusedAiWindow?.id === w.id && !staged,
      minimized: w.minimized,
    }))
    const osTabs: WaybarWindowTab[] = tierBasicWindows.map((w) => ({
      id: w.id,
      title: w.title,
      kind: 'os',
      focused: focusedBasicWindow?.id === w.id && !staged,
      minimized: w.minimized,
    }))
    const hydraTabs: WaybarWindowTab[] = tierChildHydraWindows.map((w) => ({
      id: `hydra:${w.key}`,
      title: w.title,
      kind: 'os',
      focused: focusedChildHydraWindow?.key === w.key && !staged,
      minimized: w.minimized,
    }))
    return [...aiTabs, ...osTabs, ...hydraTabs]
  }, [tierAiWindows, tierBasicWindows, tierChildHydraWindows, focusedAiWindow?.id, focusedBasicWindow?.id, focusedChildHydraWindow?.key, staged])

  const taskbarWindows = useMemo<TaskbarWindowChip[]>(
    () =>
      waybarWindows.map((w) => ({
        appId: `${w.kind}:${w.id}`,
        title: w.title,
        minimized: w.minimized,
        focused: w.focused,
        kind: w.kind,
      })),
    [waybarWindows],
  )

  useEffect(() => {
    return agUiBus.subscribeBatched(
      () => {
        setPulseNonce((n) => n + 1)
      },
      { minFrameMs: 250, skipWhenHidden: true },
    )
  }, [])

  const prevHasActiveWindowRef = useRef(hasActiveWindow)
  useEffect(() => {
    const prev = prevHasActiveWindowRef.current
    prevHasActiveWindowRef.current = hasActiveWindow
    if (!prev && hasActiveWindow) {
      setBarLane('window')
    } else if (prev && !hasActiveWindow) {
      setBarLane((cur) => (cur === 'window' ? (workspace === 2 ? 'agents' : 'ring') : cur))
    }
  }, [hasActiveWindow, workspace])

  useEffect(() => {
    const tick = () => {
      const next = formatWaybarClock(new Date())
      setClockText((prev) => (prev === next ? prev : next))
    }
    const handle = scheduleVisibilityAwareInterval(tick, {
      intervalMs: 30_000,
      immediate: true,
      hiddenMode: 'pause',
      backoffOnError: false,
    })
    return () => handle.stop()
  }, [])

  const firePulse = useCallback(() => {
    setPulseNonce((n) => n + 1)
  }, [])

  // Subscribe to native spatial desktop scene switches (`uprize:scene`)
  useEffect(() => {
    return subscribeNativeScene((scene) => {
      const normalized = scene.trim().toLowerCase()
      if (normalized === 'beadspace') {
        setWorkspace(2)
        setFieldOnly(false)
        setRolodexOpen(false)
        setRadialOpen(false)
        setEarthExpanded(false)
        setBarLane('agents')
        firePulse()
      } else if (normalized === 'globe') {
        setWorkspace(3)
        setFieldOnly(false)
        setRolodexOpen(false)
        setRadialOpen(false)
        setEarthExpanded(true)
        setBarLane('xr')
        dispatchContextEvent({ type: 'workspace', workspace_id: 3, summary: 'Workspace 3 — Planet Earth 3D Globe' })
        firePulse()
      } else if (normalized === 'rolodex') {
        setRadialOpen(false)
        setEarthExpanded(false)
        setRolodexOpen(true)
        setBarLane('rolodex')
        firePulse()
      } else if (normalized === 'swarm' || normalized === 'desktop') {
        setWorkspace(1)
        setFieldOnly(false)
        setRolodexOpen(false)
        setRadialOpen(false)
        setEarthExpanded(false)
        setBarLane('ring')
        firePulse()
      }
    })
  }, [firePulse])

  // Track timestamp of user-initiated tier switches so stale 1.5s OS-state polls never bounce the UI back
  const lastLocalTierSwitchRef = useRef<number>(0)
  const lastLocalAppearanceSwitchRef = useRef<number>(0)
  const [isEmbedded, setIsEmbedded] = useState(false)
  const [embedHidePrompt, setEmbedHidePrompt] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const sp = new URLSearchParams(window.location.search)
    setIsEmbedded(sp.get('embed') === '1' || sp.get('embed') === 'true' || window.self !== window.top)
    if (sp.get('hidePrompt') === '1' || sp.get('hidePrompt') === 'true') {
      setEmbedHidePrompt(true)
    }
  }, [])
  const workspaceChrome = useMemo(
    () =>
      computeWorkspaceChromeInsets({
        isEmbedded,
        activeOsTier,
        shellMode,
        adaptiveBarEnabled: adaptiveBarState.enabled,
        openWindowCount: waybarWindows.length,
      }),
    [isEmbedded, activeOsTier, shellMode, adaptiveBarState.enabled, waybarWindows.length],
  )
  const windowRectOpts = useMemo(
    () => ({
      showWindowStrip: workspaceChrome.showWindowStrip,
      showAdaptiveBar: workspaceChrome.showAdaptiveBar,
    }),
    [workspaceChrome.showWindowStrip, workspaceChrome.showAdaptiveBar],
  )
  const [nativeHidden, setNativeHidden] = useState(false)
  const [themePickerOpen, setThemePickerOpen] = useState(false)
  const themePickerRef = useRef<HTMLDivElement | null>(null)
  const layer1Ref = useRef<HTMLDivElement | null>(null)
  const [snapPreviewZone, setSnapPreviewZone] = useState<WindowSnapZone | null>(null)
  const activeDragSnapRef = useRef<{
    kind: 'os' | 'ai' | 'hydra'
    id: string
    pointerId: number
    zone: WindowSnapZone | null
  } | null>(null)
  const [windowSwitcherOpen, setWindowSwitcherOpen] = useState(false)
  const [windowSwitcherKey, setWindowSwitcherKey] = useState<string | null>(null)
  const snapFocusedWindowRef = useRef<(zone: WindowSnapZone) => void>(() => {})
  const stepWindowSwitcherRef = useRef<(direction: 1 | -1) => void>(() => {})
  const commitWindowSwitcherRef = useRef<(explicitKey?: string | null) => void>(() => {})


  useEffect(() => {
    if (activeOsTier !== 'fairies' && earthExpanded) {
      setEarthExpanded(false)
    }
  }, [activeOsTier, earthExpanded])

  useEffect(() => {
    if (activeOsTier === 'hearth' && appearance !== 'hearth') {
      setAppearance('hearth')
      return
    }
    if (activeOsTier !== 'hearth' && appearance === 'hearth') {
      setAppearance('aither')
      return
    }
    if (typeof document === 'undefined') return
    document.documentElement.dataset.appearance = appearance
    document.documentElement.dataset.darkglassTheme = darkglassTheme
    document.documentElement.dataset.osTier = activeOsTier
    try { window.localStorage.setItem('uprizeos:appearance:v2', appearance) } catch { /* ignore */ }
    try { window.localStorage.setItem(DARKGLASS_THEME_STORAGE_KEY, darkglassTheme) } catch { /* ignore */ }
  }, [appearance, darkglassTheme, activeOsTier])

  // Load canonical live DarkGlass stylesheet + active preset from awnix0 loopback bridge (zero localhost probing on public web)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    try {
      const saved = window.localStorage.getItem(DARKGLASS_THEME_STORAGE_KEY)
      if (saved) {
        const norm = normalizeDarkglassPreset(saved)
        setDarkglassTheme(norm)
        document.documentElement.dataset.darkglassTheme = norm
      }
    } catch { /* ignore */ }

    if (!isPlatformBridgeAvailable()) return
    if (!document.getElementById('dg-theme-css')) {
      const link = document.createElement('link')
      link.id = 'dg-theme-css'
      link.rel = 'stylesheet'
      link.href = '/api/theme/darkglass.css'
      document.head.appendChild(link)
    }
    let cancelled = false
    void fetch('/api/theme', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; preset?: string } | null) => {
        if (cancelled || !data?.preset) return
        const norm = normalizeDarkglassPreset(data.preset)
        setDarkglassTheme(norm)
        document.documentElement.dataset.darkglassTheme = norm
      })
      .catch(() => { /* graceful fallback to embedded globals.css tokens */ })
    return () => {
      cancelled = true
    }
  }, [])

  const emitParentTierChanged = useCallback(
    (tierId: 'homeos' | 'aitheros' | 'uprizeos' | 'fairies' | 'zen') => {
      if (typeof window === 'undefined' || window.self === window.top) return
      try {
        window.parent.postMessage({ type: 'uprize:tier_changed', tier: tierId }, '*')
      } catch {
        /* ignore */
      }
    },
    [],
  )

  // OpenAW parent iframe parity bridge (live theme, 5-mode tier & workspace context sync)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onMsg = (ev: MessageEvent) => {
      if (!ev.origin || !/^(https:\/\/([a-z0-9-]+\.)?(openaw\.org|aitherium\.com|a30\.sh|fairies\.space)|https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?)$/i.test(ev.origin)) return
      const d = ev.data as {
        type?: string
        theme?: string
        mode?: string
        surface?: string
        accent?: string
        tier?: string
        app?: string
        workspace?: string
        project?: string
        slug?: string
        apiBase?: string
        token?: string
        q?: string
        prompt?: string
        specialist?: string
        from?: string
      } | null
      if (!d || typeof d !== 'object') return
      if (d.type === 'openaw:theme') {
        const rawMode = String(d.mode || '').trim().toLowerCase()
        const rawSurface = String(d.surface || '').trim().toLowerCase()
        const rawAccent = String(d.accent || '').trim().toLowerCase()
        const rawTheme = String(d.theme || '').trim().toLowerCase()
        let norm: ThemePaletteId
        if (rawMode === 'light' || rawSurface === 'papyrus' || rawSurface === 'white' || rawTheme === 'daylight' || rawTheme.startsWith('light')) {
          norm = 'daylight'
        } else if (rawAccent && (!rawTheme || rawTheme === 'dark' || rawTheme === 'dark-obsidian' || rawTheme === 'dark-grey')) {
          norm = normalizeThemePalette(rawAccent)
        } else if (rawTheme || rawAccent || rawSurface) {
          norm = normalizeThemePalette(rawTheme || rawAccent || rawSurface)
        } else {
          return
        }
        document.documentElement.dataset.appearance = norm
        setAppearance(norm)
      } else if (d.type === 'openaw:tier' && d.tier) {
        const t = String(d.tier).trim().toLowerCase()
        const reqTheme = d.theme ? normalizeThemePalette(d.theme) : null
        const tierWorkspace = String(d.workspace || d.project || d.slug || '').trim().toLowerCase()
        if (tierWorkspace) {
          const ctx = setOpenawContext({
            slug: tierWorkspace,
            ...(d.apiBase ? { apiBase: d.apiBase } : {}),
            ...(d.token ? { token: d.token } : {}),
          })
          if (ctx.slug) {
            setHydraOrg(ctx.slug)
            void fetchOpenawWfpApps(ctx.slug).then((apps) => {
              if (apps.length > 0) setDeployedProjects(apps)
            })
          }
        }
        // Always reset sub-views (e.g. Live Agent Swarm / workspace 2, globe, overlays) when tier is selected or re-clicked
        setWorkspace(1)
        setEarthExpanded(false)
        setRolodexOpen(false)
        setRadialOpen(false)
        setHydraRailOpen(false)
        setFieldOnly(false)
        setStaged(false)
        if (t === 'hearth' || t === 'homeos') {
          setActiveOsTier('hearth')
          setShellMode('workspace')
          document.documentElement.dataset.appearance = 'hearth'
          setAppearance('hearth')
        } else if (t === 'aitheros') {
          setActiveOsTier('aitheros')
          setShellMode('workspace')
          setAppearance((cur) => (reqTheme && reqTheme !== 'hearth' ? reqTheme : cur === 'hearth' ? 'aither' : cur))
        } else if (t === 'uprizeos') {
          setActiveOsTier('uprizeos')
          setShellMode('hydra')
          setAppearance((cur) => (reqTheme && reqTheme !== 'hearth' ? reqTheme : cur === 'hearth' ? 'aither' : cur))
        } else if (t === 'fairies') {
          setActiveOsTier('fairies')
          setShellMode('workspace')
          setAppearance((cur) => (reqTheme && reqTheme !== 'hearth' ? reqTheme : cur === 'hearth' ? 'aither' : cur))
        } else if (t === 'zen') {
          setShellMode('zen')
        }
      } else if (d.type === 'openaw:open_app' && d.app) {
        window.dispatchEvent(new CustomEvent('uprize:scene', { detail: { scene: String(d.app) } }))
      } else if (d.type === 'openaw:a30_handoff' || d.type === 'a30:handoff_fairies') {
        const handoffWs = String(d.workspace || d.project || d.slug || '').trim().toLowerCase()
        if (handoffWs) {
          setOpenawContext({ slug: handoffWs })
          setHydraOrg(handoffWs)
        }
        const hq = String(d.q || d.prompt || '').trim()
        const hSpec = String(d.specialist || '').trim().toLowerCase()
        const hFrom = String(d.from || 'a30').trim().toLowerCase()
        setFairiesContext({ ...(hq ? { q: hq } : {}), ...(hSpec ? { specialist: hSpec } : {}), from: hFrom })
        setActiveOsTier('fairies')
        setShellMode('workspace')
        if (hq) setPromptInput(hq)
        if (hSpec === 'swarms' || hSpec === 'swarm') {
          setWorkspace(2)
        } else if (hSpec === 'earth' || hSpec === 'osint' || hSpec === 'osint_earth') {
          setWorkspace(1)
          setEarthExpanded(true)
        } else if (hSpec === 'mesh' || hSpec === 'pxe') {
          setWorkspace(1)
          openBasicWindow('server_manager')
        } else if (hq) {
          setWorkspace(1)
          void spawnOrUpdateDynamicUi(hq, { verb: hSpec || 'fabric' })
        }
      } else if (d.type === 'openaw:context') {
        const msgSlug = String(d.workspace || d.project || d.slug || '').trim().toLowerCase()
        const ctx = setOpenawContext({
          ...(msgSlug ? { slug: msgSlug } : {}),
          ...(d.apiBase ? { apiBase: d.apiBase } : {}),
          ...(d.token ? { token: d.token } : {}),
        })
        if (ctx.slug) {
          setHydraOrg(ctx.slug)
          void fetchOpenawWfpApps(ctx.slug).then((apps) => {
            if (apps.length > 0) setDeployedProjects(apps)
          })
        }
      } else if (d.type === 'openaw:embed_config') {
        const hp = (d as unknown as { hidePrompt?: unknown }).hidePrompt
        if (typeof hp === 'boolean') setEmbedHidePrompt(hp)
      } else if (d.type === 'openaw:dynamic_ui') {
        const payload = d as unknown as {
          title?: string
          subtitle?: string
          prompt?: string
          htmlSource?: string
          a2uiSource?: string
          verb?: string
          agentId?: string
        }
        const promptText = String(payload.prompt || payload.title || 'Agent Dynamic UI')
        if (payload.htmlSource || payload.a2uiSource) {
          const winId = `aiw_msg_${Date.now().toString(36)}`
          const z = ++nextZRef.current
          const embNow = typeof window !== 'undefined' && window.self !== window.top
          setAiWindows((prev) => {
            const rect = computeBoundedWindowRect(960, 640, prev.length, embNow)
            return [
              ...prev,
              {
                id: winId,
                ownerTier: activeOsTier,
                surfaceId: `oaw_${Date.now().toString(36)}`,
                title: String(payload.title || promptText.slice(0, 34)),
                subtitle: String(payload.subtitle || 'Agent-Generated Dynamic UI'),
                prompt: promptText,
                verb: payload.verb || 'create',
                accent: ACCENT_HEX,
                engine: payload.htmlSource ? 'local-html' : 'a2ui-compiler',
                htmlSource: payload.htmlSource,
                a2uiSource: payload.a2uiSource,
                actions: [],
                history: [],
                loading: false,
                minimized: false,
                maximized: shouldDefaultWindowMaximized(embNow),
                x: rect.x,
                y: rect.y,
                w: rect.w,
                h: rect.h,
                z,
                agentId: payload.agentId,
              },
            ]
          })
          setActiveWinRef({ kind: 'ai', id: winId })
        } else {
          void spawnOrUpdateDynamicUi(promptText, { verb: payload.verb || 'create' })
        }
      } else if (d.type === 'openaw:app_deployed') {
        const app = d as unknown as {
          id?: string
          slug?: string
          name?: string
          title?: string
          url?: string
          summary?: string
          htmlSource?: string
          a2uiSource?: string
          status?: 'project' | 'completed'
        }
        const entry: DeployedProjectEntry = {
          id: String(app.id || app.slug || `app_${Date.now()}`),
          slug: String(app.slug || app.id || 'custom-app'),
          title: String(app.title || app.name || app.slug || 'Deployed App'),
          summary: String(app.summary || 'Deployed from OpenAW Build App'),
          url: app.url ? String(app.url) : undefined,
          htmlSource: app.htmlSource ? String(app.htmlSource) : undefined,
          a2uiSource: app.a2uiSource ? String(app.a2uiSource) : undefined,
          status: app.status === 'completed' ? 'completed' : 'project',
        }
        setDeployedProjects((prev) => [entry, ...prev.filter((x) => x.id !== entry.id)])
        if (entry.htmlSource || entry.a2uiSource) {
          const winId = `aiw_dep_${Date.now().toString(36)}`
          const z = ++nextZRef.current
          const embNow = typeof window !== 'undefined' && window.self !== window.top
          setAiWindows((prev) => {
            const rect = computeBoundedWindowRect(960, 640, prev.length, embNow)
            return [
              ...prev,
              {
                id: winId,
                ownerTier: activeOsTier,
                surfaceId: `dep_${entry.slug}`,
                title: entry.title,
                subtitle: entry.summary,
                prompt: entry.title,
                verb: 'create',
                accent: ACCENT_HEX,
                engine: entry.htmlSource ? 'local-html' : 'a2ui-compiler',
                htmlSource: entry.htmlSource,
                a2uiSource: entry.a2uiSource,
                actions: [],
                history: [],
                loading: false,
                minimized: false,
                maximized: shouldDefaultWindowMaximized(embNow),
                x: rect.x,
                y: rect.y,
                w: rect.w,
                h: rect.h,
                z,
              },
            ]
          })
          setActiveWinRef({ kind: 'ai', id: winId })
        } else if (entry.url) {
          openBasicWindow('browser', entry.url)
        }
      }
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [])

  const handleSelectTheme = useCallback(async (next: ThemePaletteId) => {
    lastLocalAppearanceSwitchRef.current = Date.now()
    const mappedDg = normalizeDarkglassPreset(next)
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.appearance = next
      document.documentElement.dataset.darkglassTheme = mappedDg
      document.documentElement.dataset.osTier = activeOsTier
    }
    setAppearance(next)
    setDarkglassTheme(mappedDg)
    setThemePickerOpen(false)
    if (typeof window !== 'undefined' && window.self !== window.top && typeof window.parent?.postMessage === 'function') {
      try {
        window.parent.postMessage({ type: 'uprize:theme', theme: next }, '*')
      } catch { /* ignore */ }
    }
    await switchNativeAppearance(next)
  }, [activeOsTier])

  const handleSelectDarkglassTheme = useCallback(async (preset: DarkglassPresetId) => {
    lastLocalAppearanceSwitchRef.current = Date.now()
    const meta = DARKGLASS_THEME_PRESETS.find((p) => p.id === preset) ?? DARKGLASS_THEME_PRESETS[0]
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.darkglassTheme = preset
      document.documentElement.dataset.appearance = meta.appearance
      document.documentElement.dataset.osTier = activeOsTier
    }
    setDarkglassTheme(preset)
    setAppearance(meta.appearance)
    setThemePickerOpen(false)
    try { window.localStorage.setItem(DARKGLASS_THEME_STORAGE_KEY, preset) } catch { /* ignore */ }
    if (typeof window !== 'undefined' && window.self !== window.top && typeof window.parent?.postMessage === 'function') {
      try {
        window.parent.postMessage({ type: 'uprize:theme', theme: preset }, '*')
      } catch { /* ignore */ }
    }
    if (isPlatformBridgeAvailable()) {
      void fetch('/api/theme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preset }),
      }).catch(() => { /* ignore */ })
    }
    await switchNativeAppearance(meta.appearance)
  }, [activeOsTier])

  // Subscribe to instant native OS tier switches (`uprize:tier` pushed by aither-desktop socket)
  useEffect(() => {
    return subscribeNativeTier((tier) => {
      lastLocalTierSwitchRef.current = Date.now()
      setStageSwitching(null)
      setNativeHidden(false)
      if (typeof document !== 'undefined') {
        document.documentElement.dataset.osTier = tier
      }
      if (tier === 'hearth') {
        setActiveOsTier('hearth')
        setShellMode('workspace')
      } else if (tier === 'aitheros') {
        setActiveOsTier('aitheros')
        setShellMode('workspace')
      } else if (tier === 'uprizeos') {
        setActiveOsTier('uprizeos')
        setShellMode('hydra')
      } else if (tier === 'fairies') {
        setActiveOsTier('fairies')
        setShellMode('workspace')
      }
      firePulse()
    })
  }, [firePulse])

  useEffect(() => {
    return subscribeNativeAppearance((nextApp) => {
      lastLocalAppearanceSwitchRef.current = Date.now()
      const norm = normalizeThemePalette(nextApp)
      if (typeof document !== 'undefined') {
        document.documentElement.dataset.appearance = norm
      }
      setAppearance(norm)
    })
  }, [])

  useEffect(() => {
    return subscribeNativeVisibility((hidden) => {
      setNativeHidden(hidden)
    })
  }, [])

  // Subscribe to live native spatial desktop OS state (`uprize:os-state`)
  useEffect(() => {
    setIsNativeHost(isNativeSpatialDesktop())
    return subscribeNativeOsState((state) => {
      setNativeOsState(state)
      const hostTier = String(state.uiShell || state.stage || '').trim().toLowerCase()
      if (
        (hostTier === 'aitheros' || hostTier === 'uprizeos') &&
        Date.now() - lastLocalTierSwitchRef.current > 2200
      ) {
        setActiveOsTier((prev) => {
          if (prev === hostTier) return prev
          setShellMode(hostTier === 'aitheros' ? 'workspace' : 'hydra')
          return hostTier
        })
      }
      const rawHostApp = String(state.colorScheme || '').trim().toLowerCase()
      if (rawHostApp && Date.now() - lastLocalAppearanceSwitchRef.current > 2200) {
        const normApp = normalizeThemePalette(rawHostApp)
        setAppearance((prev) => (prev === normApp ? prev : normApp))
      }
    })
  }, [])

  const pushDispatch = useCallback((scope: string, text: string) => {
    const now = new Date()
    const at = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    setDispatches((prev) => [{ id: `${Date.now()}_${Math.random()}`, scope, text, at }, ...prev.slice(0, 8)])
    setPulseNonce((n) => n + 1)
  }, [])

  // Launch pure native UprizeOS Basic Window (Browser, Terminal, Files, Settings, ZeroAuthy, SalesCompel)
  // URL apps open inside UprizeOS's embedded Browser window (with 1-click ↗ pop-out + ✦ AI Customize) so the user stays in UprizeOS!
  const openBasicWindow = useCallback(
    (id?: BasicWindowId, url?: string) => {
      const targetId: BasicWindowId | undefined = id || (url ? 'browser' : undefined)
      if (!targetId) return
      if (isNativeSpatialDesktop() && NATIVE_BASIC_APPS.has(targetId)) {
        const payload: Record<string, unknown> = url ? { app: targetId, url } : { app: targetId }
        if (invokeNativeSpatial('app.open', payload)) {
          setRolodexOpen(false)
          setRadialOpen(false)
          setEarthExpanded(false)
          setFieldOnly(false)
          pushDispatch('NATIVE', `Opened ${BASIC_TITLES[targetId]}`)
          firePulse()
          return
        }
      }
      trackAdaptiveUsage(targetId)
      setStaged(false)
      setRolodexOpen(false)
      setRadialOpen(false)
      setEarthExpanded(false)
      setFieldOnly(false)
      const resolvedOwnerTier: 'hearth' | 'aitheros' | 'uprizeos' | 'fairies' =
        targetId === 'platform_command' ? 'fairies' : activeOsTier
      if (targetId === 'platform_command' && activeOsTier !== 'fairies') {
        setActiveOsTier('fairies')
        setShellMode('workspace')
      }
      const z = ++nextZRef.current
      setBasicWindows((prev) => {
        const existing = prev.find((w) => w.id === targetId && (w.ownerTier ?? 'uprizeos') === resolvedOwnerTier)
        if (existing) {
          return prev.map((w) =>
            w.id === targetId && (w.ownerTier ?? 'uprizeos') === resolvedOwnerTier
              ? {
                  ...clampExistingWindowRect(w, isEmbedded, windowRectOpts),
                  ownerTier: resolvedOwnerTier,
                  minimized: false,
                  z,
                  ...(url ? { initialUrl: url, showNative: true } : {}),
                }
              : w,
          )
        }
        const sz = BASIC_SIZES[targetId]
        const tierCount = prev.filter((w) => (w.ownerTier ?? 'uprizeos') === resolvedOwnerTier).length
        const rect = computeBoundedWindowRect(sz.w, sz.h, tierCount, isEmbedded, windowRectOpts)
        return [
          ...prev,
          {
            id: targetId,
            ownerTier: resolvedOwnerTier,
            title: BASIC_TITLES[targetId],
            ...(url ? { initialUrl: url } : {}),
            minimized: false,
            maximized: shouldDefaultWindowMaximized(isEmbedded),
            x: rect.x,
            y: rect.y,
            w: rect.w,
            h: rect.h,
            z,
          },
        ]
      })
      setActiveWinRef({ kind: 'os', id: targetId })
      setBarLane('window')
      dispatchContextEvent({
        type: 'window_focus',
        window: { id: targetId, title: BASIC_TITLES[targetId], app_id: targetId, backend: 'basic' },
      })
      firePulse()
    },
    [activeOsTier, dispatchContextEvent, firePulse, isEmbedded, pushDispatch, trackAdaptiveUsage, windowRectOpts],
  )

  const openFairiesPlatformCommand = useCallback(
    (tab: FairiesPlatformTab = 'software') => {
      setPlatformCommandTab(tab)
      if (activeOsTier !== 'fairies') {
        setActiveOsTier('fairies')
        setShellMode('workspace')
      }
      setWorkspace(1)
      openBasicWindow('platform_command')
      pushDispatch('FAIRIES', `Opened Platform Command · ${tab}`)
    },
    [activeOsTier, openBasicWindow, pushDispatch],
  )

  const openConnectWorkspace = useCallback(
    (tab: ConnectWorkspaceTab = 'aither_stack') => {
      setConnectWorkspaceTab(tab)
      setWorkspace(1)
      openBasicWindow('connect_workspace')
      pushDispatch('CONNECT', `Opened Connect · ${tab}`)
    },
    [openBasicWindow, pushDispatch],
  )

  const spawnChildWindow = useCallback(
    (target: { basicId?: BasicWindowId; hydraTab?: OccupySaasTab; title?: string }) => {
      if (target.basicId) {
        openBasicWindow(target.basicId)
        return
      }
      if (!target.hydraTab) return
      const tabKey = target.hydraTab
      trackAdaptiveUsage(tabKey)
      setStaged(false)
      setRolodexOpen(false)
      setRadialOpen(false)
      setEarthExpanded(false)
      setFieldOnly(false)
      const z = ++nextZRef.current
      const winKey = `head_${tabKey}`
      const defaultTitle =
        target.title ||
        `${tabKey.charAt(0).toUpperCase()}${tabKey.slice(1).replace('_', ' ')}`
      setChildHydraWindows((prev) => {
        const existing = prev.find((w) => w.key === winKey && (w.ownerTier ?? 'uprizeos') === activeOsTier)
        if (existing) {
          return prev.map((w) =>
            w.key === winKey && (w.ownerTier ?? 'uprizeos') === activeOsTier
              ? { ...clampExistingWindowRect(w, isEmbedded, windowRectOpts), ownerTier: activeOsTier, minimized: false, z }
              : w,
          )
        }
        const rect = computeBoundedWindowRect(940, 620, prev.length + basicWindows.length, isEmbedded, windowRectOpts)
        return [
          ...prev,
          {
            key: winKey,
            ownerTier: activeOsTier,
            hydraTab: tabKey,
            title: defaultTitle,
            minimized: false,
            maximized: shouldDefaultWindowMaximized(isEmbedded),
            x: rect.x,
            y: rect.y,
            w: rect.w,
            h: rect.h,
            z,
          },
        ]
      })
      setActiveWinRef({ kind: 'hydra', id: winKey })
      setBarLane('window')
      firePulse()
    },
    [activeOsTier, basicWindows.length, firePulse, isEmbedded, openBasicWindow, trackAdaptiveUsage, windowRectOpts],
  )

  // Customize ANY Basic OS Window live via prompt -> renders evolved interactive HTML5 right inside the window with Undo + Native toggle
  const customizeBasicWindow = useCallback(
    async (id: BasicWindowId, customPrompt: string) => {
      const q = customPrompt.trim()
      if (!q) return
      const current = basicWindows.find((w) => w.id === id)
      const appName = BASIC_TITLES[id]
      const runId = `run_basic_${Date.now().toString(36)}`
      agUiBus.emit({ type: 'RUN_STARTED', runId, label: `Customize ${appName}: ${q.slice(0, 50)}` })
      setBasicWindows((prev) =>
        prev.map((w) =>
          w.id === id
            ? { ...w, customLoading: true, customError: undefined, customPrompt: q, showNative: false }
            : w,
        ),
      )
      try {
        const data = await requestUprizeGenerateUi({
          prompt: `${appName} app customization: ${q}`,
          verb: id === 'salescompel' ? 'finance' : id === 'browser' ? 'research' : 'create',
          appContext: appName,
          previousHtml: current?.customHtml,
          contextEnvelope: contextEnvelopeRef.current,
        })
        refreshQuotaState()
        if (!data.ok || (!data.htmlSource && !data.a2uiSource)) {
          throw new Error('Customization failed')
        }
        setBasicWindows((prev) =>
          prev.map((w) => {
            if (w.id !== id) return w
            const nextHist =
              w.customHtml || w.customA2ui
                ? [
                    ...(w.customHistory || []).slice(-6),
                    {
                      html: w.customHtml || '',
                      a2uiSource: w.customA2ui,
                      title: w.customTitle || w.title,
                      prompt: w.customPrompt || '',
                    },
                  ]
                : w.customHistory || []
            return {
              ...w,
              customHtml: data.htmlSource || undefined,
              customA2ui: data.a2uiSource || undefined,
              customTitle: data.title || `${appName} · Custom`,
              customPrompt: q,
              customHistory: nextHist,
              customLoading: false,
              customError: undefined,
              showNative: false,
            }
          }),
        )
        agUiBus.emit({ type: 'RUN_FINISHED', runId, label: `Customized ${appName}` })
        dispatchContextEvent({ type: 'step', kind: 'ui_gen', summary: `Customized ${appName}: ${q.slice(0, 80)}` })
        pushDispatch('CUSTOMIZE', `${appName}: ${q.slice(0, 48)}`)
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Customization failed'
        setBasicWindows((prev) =>
          prev.map((w) => (w.id === id ? { ...w, customLoading: false, customError: msg } : w)),
        )
        agUiBus.emit({ type: 'RUN_ERROR', runId, label: msg })
        pushDispatch('ERROR', msg)
      }
    },
    [basicWindows, dispatchContextEvent, pushDispatch, refreshQuotaState],
  )

  const undoBasicCustom = useCallback((id: BasicWindowId) => {
    setBasicWindows((prev) =>
      prev.map((w) => {
        if (w.id !== id || !w.customHistory || w.customHistory.length === 0) return w
        const hist = [...w.customHistory]
        const prevSnap = hist.pop()!
        return {
          ...w,
          customHtml: prevSnap.html || undefined,
          customA2ui: prevSnap.a2uiSource,
          customTitle: prevSnap.title,
          customPrompt: prevSnap.prompt,
          customHistory: hist,
          showNative: false,
        }
      }),
    )
  }, [])

  // Spawn or evolve a Dynamic AI Window (A2UI v0.9) via POST /api/uprize/generate-ui
  const spawnOrUpdateDynamicUi = useCallback(
    async (
      prompt: string,
      opts?: {
        verb?: string
        existingWindowId?: string
        surfaceId?: string
        previousHtml?: string
        currentSpec?: string
        action?: { name: string; sourceComponentId?: string; context?: Record<string, unknown> }
      },
    ) => {
      const isUpdate = Boolean(opts?.existingWindowId)
      if (!isUpdate && isNativeSpatialDesktop()) {
        if (invokeNativeSpatial('a2ui.spawn', { prompt })) {
          setStaged(false)
          setRolodexOpen(false)
          setRadialOpen(false)
          setEarthExpanded(false)
          setFieldOnly(false)
          pushDispatch('AI APP', `Spawned ${prompt.slice(0, 48)}`)
          speakShortReply('Opening dynamic app', ttsEnabled)
          firePulse()
          return
        }
      }

      const runId = `run_${Date.now().toString(36)}`
      const verb = opts?.verb || activeVerb.id
      const winId = opts?.existingWindowId || `aiw_${Date.now().toString(36)}`

      agUiBus.emit({ type: 'RUN_STARTED', runId, label: prompt.slice(0, 60) })
      setGeneratingUi(true)
      setStaged(false)
      setRolodexOpen(false)
      setRadialOpen(false)
      setEarthExpanded(false)
      setFieldOnly(false)

      const z = ++nextZRef.current
      if (!isUpdate) {
        const rect = computeBoundedWindowRect(960, 640, aiWindows.length, isEmbedded, windowRectOpts)
        const placeholder: DynamicAiWindow = {
          id: winId,
          ownerTier: activeOsTier,
          surfaceId: opts?.surfaceId || `up_${verb}_${Date.now().toString(36)}`,
          title: prompt.slice(0, 34),
          subtitle: 'Generating dynamic UI...',
          prompt,
          verb,
          accent: ACCENT_HEX,
          engine: 'local-html',
          actions: [],
          history: [],
          loading: true,
          minimized: false,
          maximized: shouldDefaultWindowMaximized(isEmbedded),
          x: rect.x,
          y: rect.y,
          w: rect.w,
          h: rect.h,
          z,
        }
        setAiWindows((prev) => [...prev, placeholder])
        setActiveWinRef({ kind: 'ai', id: winId })
      } else {
        setAiWindows((prev) =>
          prev.map((w) =>
            w.id === winId
              ? { ...clampExistingWindowRect(w, isEmbedded, windowRectOpts), loading: true, error: undefined, minimized: false, z }
              : w,
          ),
        )
        setActiveWinRef({ kind: 'ai', id: winId })
      }

      try {
        agUiBus.emit({ type: 'TOOL_CALL_START', runId, label: 'generate-ui (Live HTML App)' })
        const data = await requestUprizeGenerateUi({
          prompt,
          verb,
          surfaceId: opts?.surfaceId,
          previousHtml: opts?.previousHtml,
          currentSpec: opts?.currentSpec,
          action: opts?.action,
          contextEnvelope: contextEnvelopeRef.current,
        })
        refreshQuotaState()
        if (!data.ok || (!data.htmlSource && !data.a2uiSource)) {
          throw new Error('Dynamic UI generation failed')
        }

        setAiWindows((prev) =>
          prev.map((w) => {
            if (w.id !== winId) return w
            const nextHistory =
              isUpdate && (w.htmlSource || w.a2uiSource)
                ? [
                    ...(w.history || []).slice(-6),
                    {
                      title: w.title,
                      subtitle: w.subtitle,
                      prompt: w.prompt,
                      engine: w.engine,
                      htmlSource: w.htmlSource,
                      a2uiSource: w.a2uiSource,
                      actions: w.actions,
                    },
                  ]
                : w.history || []
            return {
              ...w,
              surfaceId: data.surfaceId || w.surfaceId,
              title: data.title || w.title,
              subtitle: data.subtitle || w.subtitle,
              prompt,
              verb: data.verb || w.verb,
              accent: data.accent || w.accent,
              engine: data.engine || (data.htmlSource ? 'local-html' : 'a2ui-compiler'),
              htmlSource: data.htmlSource,
              a2uiSource: data.a2uiSource,
              actions: Array.isArray(data.actions) ? data.actions : [],
              history: nextHistory,
              error: undefined,
              loading: false,
              minimized: false,
            }
          }),
        )
        setBarLane('window')
        agUiBus.emit({
          type: 'A2UI_SURFACE',
          runId,
          surfaceId: data.surfaceId,
          label: data.title || 'Dynamic App Ready',
        })
        agUiBus.emit({ type: 'RUN_FINISHED', runId, label: data.title || 'Done' })
        dispatchContextEvent({
          type: 'window_focus',
          window: { id: winId, title: data.title || 'AI App', app_id: verb, backend: 'a2ui' },
        })
        dispatchContextEvent({
          type: 'step',
          kind: 'ui_gen',
          summary: `${isUpdate ? 'Updated' : 'Generated'} ${data.title || 'App'}${data.modelRoute ? ` via ${data.modelRoute.selected_model}` : ''}`,
        })
        pushDispatch('AI APP', `${isUpdate ? 'Updated' : 'Generated'} ${data.title || 'App'}`)
        void speakReplyWithFallback(`${isUpdate ? 'Updated' : 'Opened'} ${data.title || 'app'}`, ttsEnabled)
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Generation failed'
        agUiBus.emit({ type: 'RUN_ERROR', runId, label: msg })
        setAiWindows((prev) =>
          prev.map((w) => (w.id === winId ? { ...w, loading: false, error: msg } : w)),
        )
        pushDispatch('ERROR', msg)
      } finally {
        setGeneratingUi(false)
      }
    },
    [activeOsTier, activeVerb.id, aiWindows.length, dispatchContextEvent, firePulse, isEmbedded, pushDispatch, refreshQuotaState, ttsEnabled, windowRectOpts],
  )

  const spawnMcpUiWindow = useCallback(
    (url: string, title: string) => {
      const id = `mcp_${Date.now().toString(36)}`
      const z = ++nextZRef.current
      const mcpRect = computeBoundedWindowRect(960, 640, aiWindows.length, isEmbedded, windowRectOpts)
      setStaged(false)
      setAiWindows((prev) => [
        ...prev,
        {
          id,
          ownerTier: activeOsTier,
          surfaceId: id,
          title,
          subtitle: url,
          prompt: url,
          verb: activeVerb.id,
          accent: '#38BDF8',
          engine: 'mcp-ui',
          mcpUiUrl: url,
          actions: [],
          minimized: false,
          maximized: shouldDefaultWindowMaximized(isEmbedded),
          x: mcpRect.x,
          y: mcpRect.y,
          w: mcpRect.w,
          h: mcpRect.h,
          z,
        },
      ])
      setActiveWinRef({ kind: 'ai', id })
      setBarLane('window')
      pushDispatch('MCP-UI', `Mounted ${title}`)
    },
    [activeOsTier, activeVerb.id, aiWindows.length, isEmbedded, pushDispatch, windowRectOpts],
  )

  // Spawn a floating DynamicAiWindow owned by an A2A Agent or MCP tool surface
  const spawnAgentDynamicWindow = useCallback(
    (spec: A2aSpawnWindowSpec) => {
      const id = `a2aw_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`
      const z = ++nextZRef.current
      const src =
        spec.a2uiSource ||
        (Array.isArray(spec.a2ui_messages) && spec.a2ui_messages.length > 0
          ? spec.a2ui_messages.map((m) => JSON.stringify(m)).join('\n')
          : '')
      const actions: DynamicAiAction[] = (spec.hotbar_actions || []).map((h, i) => ({
        id: h.id || `act_${i}`,
        label: h.label || h.actionName || `Action ${i + 1}`,
        actionName: h.actionName || h.label || 'mcp_invoke',
        hint: h.hint || `${h.key || `F${i + 1}`} · ${h.label || h.actionName || 'Run'}`,
      }))
      const agentRect = computeBoundedWindowRect(960, 640, aiWindows.length, isEmbedded, windowRectOpts)
      setStaged(false)
      setRolodexOpen(false)
      setRadialOpen(false)
      setEarthExpanded(false)
      setFieldOnly(false)
      setAiWindows((prev) => [
        ...prev,
        {
          id,
          ownerTier: activeOsTier,
          surfaceId: spec.surfaceId || `a2a_${spec.agentId || 'agent'}_${Date.now().toString(36)}`,
          title: spec.title || (spec.agentId ? `@${spec.agentId}` : 'Agent Workspace'),
          subtitle: spec.subtitle || (spec.agentId ? `@${spec.agentId} · A2UI v0.9` : 'A2UI v0.9'),
          prompt: spec.prompt || spec.title || 'Agent workspace',
          verb: activeVerb.id,
          accent: spec.accent || ACCENT_HEX,
          engine: 'a2ui-compiler',
          a2uiSource: src,
          actions,
          history: [],
          loading: false,
          minimized: false,
          maximized: shouldDefaultWindowMaximized(isEmbedded),
          x: agentRect.x,
          y: agentRect.y,
          w: agentRect.w,
          h: agentRect.h,
          z,
          agentId: spec.agentId,
          agentName: spec.agentName,
          a2aTaskId: spec.a2aTaskId,
          mcpBinding: spec.mcpBinding,
          trustTier: spec.trustTier,
          handoffTargets: spec.handoffTargets,
          receiptId: spec.receiptId,
        },
      ])
      setActiveWinRef({ kind: 'ai', id })
      setBarLane('window')
      dispatchContextEvent({
        type: 'window_focus',
        window: {
          id,
          title: spec.title || spec.agentId || 'Agent UI',
          app_id: spec.agentId || 'a2a',
          backend: 'a2ui',
        },
      })
      firePulse()
      pushDispatch('A2A UI', `Spawned ${spec.agentId ? `@${spec.agentId}` : spec.title}`)
    },
    [activeOsTier, activeVerb.id, aiWindows.length, dispatchContextEvent, firePulse, isEmbedded, pushDispatch, windowRectOpts],
  )

  const summonAgentUiDirectly = useCallback(
    async (agentId: string, prompt: string) => {
      const runId = `sum_${Date.now().toString(36)}`
      agUiBus.emit({ type: 'RUN_STARTED', runId, agentId, label: `Summon @${agentId}` })
      const res = await delegateA2aTask(agentId, prompt, {
        generate_ui: true,
        context_envelope: contextEnvelopeRef.current,
      })
      const isLive = Boolean(res.ok && res.data?.a2uiSource)
      const data = isLive ? res.data : buildClientA2aDelegatePreview(agentId, prompt)
      spawnAgentDynamicWindow({
        title: data.title || `@${agentId}`,
        subtitle: isLive ? `@${agentId} · Live A2A/1.0` : `@${agentId} · Static Preview`,
        prompt,
        accent: data.accent || '#38BDF8',
        agentId,
        agentName: data.title || agentId,
        a2aTaskId: data.task?.id || data.task_id,
        surfaceId: data.surfaceId,
        a2uiSource: data.a2uiSource,
        a2ui_messages: data.a2ui_messages,
        hotbar_actions: data.hotbar_actions,
        mcpBinding: data.mcp_binding || undefined,
        trustTier: data.trust_tier,
        handoffTargets: data.handoff_targets,
        receiptId: data.receipt_id || data.audit_event_id,
      })
      agUiBus.emit({
        type: 'RUN_FINISHED',
        runId,
        agentId,
        surfaceId: data.surfaceId,
        label: `@${agentId} ready`,
      })
    },
    [spawnAgentDynamicWindow],
  )

  const openMcpToolInStudio = useCallback(
    (pack: string, tool: string) => {
      setA2aLaunchCmd({ nonce: Date.now(), tab: 'mcp', mcpPack: pack, mcpTool: tool })
      openBasicWindow('a2a_studio')
      pushDispatch('MCP-UI', `Projected ${pack}.${tool} in MCP-to-UI Studio`)
    },
    [openBasicWindow, pushDispatch],
  )

  const handleLaunchNativeApp = useCallback(
    async (idOrApp: string | NativeAppCatalogItem, tier?: PlatformTierId) => {
      const appObj = typeof idOrApp === 'string' ? nativeAppsCatalog.find((a) => a.id === idOrApp) : idOrApp
      const appId = typeof idOrApp === 'string' ? idOrApp : idOrApp.id
      const appName = appObj?.name || appId
      const resolvedTier = tier || activeOsTier
      if (isPlatformBridgeAvailable()) {
        const res = await launchNativeApp(appId, resolvedTier)
        if (res.ok && (res.data?.launched || res.data?.focused)) {
          pushDispatch('NATIVE', `${res.data.focused ? 'Focused' : 'Launched'} ${appName} (${res.data.method || 'awnix'})`)
          firePulse()
          return
        }
      }
      // Clean in-OS floating window fallback on public web or when native daemon is offline
      const lower = appId.toLowerCase()
      if (lower.includes('salescompel')) { openBasicWindow('salescompel'); return }
      if (lower.includes('zeroauthy')) { openBasicWindow('zeroauthy'); return }
      if (lower.includes('signxline') || lower.includes('gidora') || lower.includes('sophidora') || lower.includes('servidora') || lower.includes('serenehr') || lower.includes('whisperwell') || lower.includes('greetwell') || lower.includes('datawell')) {
        const head = (['signxline', 'gidora', 'sophidora', 'servidora', 'serenehr', 'whisperwell', 'greetwell', 'datawell'] as const).find((h) => lower.includes(h))
        if (head) setOccupySaasLaunchCmd({ nonce: Date.now(), tab: head, org: hydraOrg })
        openBasicWindow('occupysaas')
        return
      }
      if (lower.includes('browser')) { openBasicWindow('browser'); return }
      if (lower.includes('awsh') || lower.includes('tui') || lower.includes('terminal') || lower.includes('awdk')) { openBasicWindow('terminal'); return }
      if (lower.includes('strata') || lower.includes('files') || lower.includes('aitherone')) { openBasicWindow('files'); return }
      if (lower.includes('mail') || lower.includes('proton')) { openBasicWindow('proton'); return }
      if (lower.includes('artcraft')) {
        openBasicWindow('browser', resolveBasicAppUrl({ url: 'https://getartcraft.com/', nativeUrl: 'http://127.0.0.1:12345' }))
        return
      }
      if (lower.includes('theme') || lower.includes('settings') || lower.includes('care')) { openBasicWindow('settings'); return }
      if (appObj?.cloud_url) {
        openBasicWindow('browser', appObj.cloud_url)
        return
      }
      void summonAgentUiDirectly(appId, `Launch ${appName} sovereign workspace for ${resolvedTier}`)
    },
    [activeOsTier, firePulse, hydraOrg, nativeAppsCatalog, openBasicWindow, pushDispatch, summonAgentUiDirectly],
  )

  const spawnPlatformChildWindow = useCallback(
    (target: FairiesPlatformChildWindowTarget) => {
      if (target.url) {
        if (target.url.includes('a30.sh')) {
          spawnMcpUiWindow(target.url, target.title || 'A2A Engine · a30.sh')
        } else {
          openBasicWindow('browser', target.url)
        }
        return
      }
      if (target.basicId) {
        if (target.basicId === 'a2a_studio') {
          setA2aLaunchCmd({ nonce: Date.now(), tab: 'mcp', org: hydraOrg })
        }
        openBasicWindow(target.basicId)
        return
      }
      if (target.agentId) {
        void summonAgentUiDirectly(
          target.agentId,
          target.prompt || `Open @${target.agentId} FAIRIES platform workspace`,
        )
        return
      }
      if (target.prompt) {
        void spawnOrUpdateDynamicUi(target.prompt, { verb: 'platform' })
      }
    },
    [hydraOrg, openBasicWindow, spawnMcpUiWindow, spawnOrUpdateDynamicUi, summonAgentUiDirectly],
  )

  const handleDynamicWindowHandoff = useCallback(
    async (win: DynamicAiWindow, toAgent: string) => {
      const fromAgent = win.agentId || 'hydra'
      const prompt = `Handoff from @${fromAgent} (${win.title}): continue workflow`
      const runId = `ho_${Date.now().toString(36)}`
      agUiBus.emit({
        type: 'A2A_HANDOFF',
        runId,
        agentId: toAgent,
        taskId: win.a2aTaskId,
        label: `@${fromAgent} → @${toAgent}`,
      })
      const res = await handoffA2aTask({
        from_agent: fromAgent,
        to_agent: toAgent,
        parent_task_id: win.a2aTaskId || win.id,
        prompt,
        generate_ui: true,
      })
      const isLive = Boolean(res.ok && res.data?.a2uiSource)
      const data = isLive
        ? res.data
        : buildClientA2aDelegatePreview(toAgent, prompt, {
            parent_task_id: win.a2aTaskId || win.id,
            handoff_from: fromAgent,
          })
      spawnAgentDynamicWindow({
        title: data.title || `@${toAgent}`,
        subtitle: `Handoff from @${fromAgent} · ${isLive ? 'Live A2A' : 'Preview'}`,
        prompt,
        accent: data.accent || '#38BDF8',
        agentId: toAgent,
        agentName: data.title || toAgent,
        a2aTaskId: data.task?.id || data.task_id,
        surfaceId: data.surfaceId,
        a2uiSource: data.a2uiSource,
        a2ui_messages: data.a2ui_messages,
        hotbar_actions: data.hotbar_actions,
        mcpBinding: data.mcp_binding || undefined,
        trustTier: data.trust_tier,
        handoffTargets: data.handoff_targets,
        receiptId: data.receipt_id || data.audit_event_id,
      })
      pushDispatch('A2A HANDOFF', `@${fromAgent} → @${toAgent}`)
    },
    [pushDispatch, spawnAgentDynamicWindow],
  )

  const selectWorkspace = useCallback(
    (next: UprizeWorkspaceId) => {
      if (isNativeSpatialDesktop()) {
        invokeNativeSpatial('workspace.switch', { id: next })
      }
      setWorkspace(next)
      setFieldOnly(false)
      setRolodexOpen(false)
      setRadialOpen(false)
      setEarthExpanded(next === 3 && activeOsTier === 'fairies')
      dispatchContextEvent({ type: 'workspace', workspace_id: next })
      if (next === 1 || next === 2) {
        if (visibleBasicWindows.length > 0 || visibleAiWindows.length > 0) setStaged(true)
        setBarLane(next === 2 ? 'agents' : 'ring')
      } else if (next === 3) {
        setBarLane('xr')
      } else if (next === 4) {
        if (activeOsTier === 'fairies') {
          if (visibleBasicWindows.length > 0 || visibleAiWindows.length > 0) setStaged(true)
          setBarLane('ring')
          pushDispatch('NEURALNET', 'AitherNet Universe, L0–L12 NeuralNet & AitherPulse active')
        } else if (isNativeSpatialDesktop()) {
          pushDispatch('WS4', 'Dynamic AI Apps workspace active')
        } else {
          setStaged(false)
          if (aiWindows.length === 0) {
            void spawnOrUpdateDynamicUi(
              'Build an interactive UprizeOS Enterprise Command Board with AitherIdentity posture, SalesCompel pipeline KPIs, and AI Quota status',
              { verb: 'finance' },
            )
            if (isPlatformBridgeAvailable()) {
              setMcpUiOpen(true)
            }
          } else {
            const target = aiWindows[aiWindows.length - 1]
            setAiWindows((prev) => prev.map((w) => ({ ...w, minimized: false })))
            setActiveWinRef({ kind: 'ai', id: target.id })
            setBarLane('window')
          }
        }
      }
      firePulse()
    },
    [activeOsTier, aiWindows, dispatchContextEvent, firePulse, pushDispatch, spawnOrUpdateDynamicUi, visibleAiWindows.length, visibleBasicWindows.length],
  )

  useEffect(() => {
    try { window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks)) } catch { /* ignore */ }
  }, [tasks])
  useEffect(() => {
    try { window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(historyScores)) } catch { /* ignore */ }
  }, [historyScores])

  // Poll live telemetry + live BeadSpace summary + Edge/Quota telemetry (visibility-aware, overlap-safe, deduped)
  useEffect(() => {
    refreshQuotaState()
    if (isStaticOnlyHost()) return
    let cancelled = false
    const poll = async (): Promise<boolean> => {
      let anySuccess = false

      const edgeTask = getEdgeWorkerTelemetry()
        .then((tel) => {
          if (cancelled || !tel) return
          anySuccess = true
          const onlineWorkers = tel.edge_workers.filter((w) => w.online).length
          setCompute((prev) => {
            const next: ComputeSnapshot = {
              agentsOnline: Math.max(prev.agentsOnline, onlineWorkers * 3 + 6),
              llmInFlight: Math.max(prev.llmInFlight, tel.microswarms.filter((m) => m.online).length),
              computePct: tel.edge_workers.length > 0 ? Math.max(24, Math.round((onlineWorkers / tel.edge_workers.length) * 100)) : prev.computePct,
              live: prev.live || onlineWorkers > 0 || tel.quota.available,
            }
            return recordsEqual(prev, next) ? prev : next
          })
        })
        .catch(() => { /* stay resilient */ })

      const pulseTask = platformFetch<{
        agents?: { online?: number }
        llm?: { in_flight?: number }
        gpu?: { pools?: Array<{ percent?: number }> }
        services?: { healthy?: number; online?: number; total?: number }
        pulse?: {
          pain_level?: string
          active_pain_signals?: number
          cpu_percent?: number
        }
      }>('/api/platform-pulse', { timeoutMs: 4500 })
        .then((res) => {
          if (cancelled || !res.ok || !res.data) return
          anySuccess = true
          const d = res.data
          const pools = Array.isArray(d.gpu?.pools) ? d.gpu.pools : []
          const pcts = pools
            .map((p) => (typeof p?.percent === 'number' ? p.percent : null))
            .filter((n): n is number => n !== null)
          const avgPct = pcts.length > 0 ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 50
          const nextCompute: ComputeSnapshot = {
            agentsOnline: typeof d.agents?.online === 'number' ? d.agents.online : 12,
            llmInFlight: typeof d.llm?.in_flight === 'number' ? d.llm.in_flight : 0,
            computePct: avgPct,
            live: true,
          }
          setCompute((prev) => (recordsEqual(prev, nextCompute) ? prev : nextCompute))
          if (d.pulse || d.services) {
            const online =
              typeof d.services?.healthy === 'number'
                ? d.services.healthy
                : typeof d.services?.online === 'number'
                  ? d.services.online
                  : undefined
            const total = typeof d.services?.total === 'number' ? d.services.total : undefined
            const nextPulse: WaybarPulseStatus = {
              painLevel: typeof d.pulse?.pain_level === 'string' ? d.pulse.pain_level : 'none',
              activePain: typeof d.pulse?.active_pain_signals === 'number' ? d.pulse.active_pain_signals : 0,
              cpuPercent: typeof d.pulse?.cpu_percent === 'number' ? Math.round(d.pulse.cpu_percent) : undefined,
              servicesOnline: online,
              servicesTotal: total,
              live: true,
            }
            setPulseVital((prev) => (recordsEqual(prev, nextPulse) ? prev : nextPulse))
          }
        })
        .catch(() => { /* stay resilient */ })

      const graphTask = platformFetch<{
        meta?: { total_beads?: number; total?: number; active?: number; clusters?: string[]; sources?: Record<string, string> }
        nodes?: Array<{ status?: string; cluster?: string }>
      }>('/api/beadspace/graph?view=public', { timeoutMs: 5000 })
        .then((res) => {
          if (cancelled || !res.ok || !res.data) return
          anySuccess = true
          const b = res.data
          const meta = b.meta || {}
          const nodes = Array.isArray(b.nodes) ? b.nodes : []
          const rawClusters: string[] = Array.isArray(meta.clusters) && meta.clusters.length > 0
            ? meta.clusters
            : nodes.map((n) => n.cluster || 'agent')
          setWorkSummary((prev) => {
            const next: AgentWorkSummary = {
              totalBeads: typeof meta.total_beads === 'number' ? meta.total_beads : typeof meta.total === 'number' ? meta.total : nodes.length || prev.totalBeads,
              activeCount: typeof meta.active === 'number' ? meta.active : nodes.filter((n) => n.status === 'in_progress').length,
              clusters: rawClusters.length > 0 ? Array.from(new Set(rawClusters.map(normalizeAgentRole))) : prev.clusters,
              sources: meta.sources || { graph: 'live' },
              live: true,
            }
            const sameClusters =
              prev.clusters.length === next.clusters.length &&
              prev.clusters.every((c, idx) => c === next.clusters[idx])
            if (
              prev.totalBeads === next.totalBeads &&
              prev.activeCount === next.activeCount &&
              prev.live === next.live &&
              sameClusters &&
              recordsEqual(prev.sources, next.sources)
            ) {
              return prev
            }
            return next
          })
        })
        .catch(() => { /* stay resilient */ })

      await Promise.allSettled([edgeTask, pulseTask, graphTask])
      return anySuccess
    }
    const handle = scheduleVisibilityAwareInterval(poll, {
      intervalMs: 14_000,
      immediate: true,
      hiddenMode: 'pause',
      preventOverlap: true,
      backoffOnError: true,
      maxBackoffMs: 60_000,
    })
    return () => {
      cancelled = true
      handle.stop()
    }
  }, [refreshQuotaState])

  // Fetch live global headlines for Planet Earth & Radial (sanitized)
  useEffect(() => {
    if (isStaticOnlyHost()) return
    let cancelled = false
    void platformFetch<{
      verbs?: ActivityVerb[]
      liveExtras?: Record<string, ActivityNode[]>
      headlines?: EarthOsintHeadline[]
      shadowbroker?: { headlines?: EarthOsintHeadline[] }
      aithernet?: { headlines?: EarthOsintHeadline[] }
    }>(`/api/activity-rings?mode=${encodeURIComponent(activeVerbId)}&device=desktop`, {
      timeoutMs: 4500,
    })
      .then((res) => {
        if (cancelled || !res.ok || !res.data) return
        const data = res.data
        if (Array.isArray(data.verbs) && data.verbs.length >= 11) {
          setVerbs(data.verbs.map(sanitizeVerbForUprize))
        }
        if (data.liveExtras && typeof data.liveExtras === 'object') {
          const cleanExtras: Record<string, ActivityNode[]> = {}
          for (const [k, arr] of Object.entries(data.liveExtras)) {
            if (Array.isArray(arr)) {
              cleanExtras[k] = arr.map((n) => ({
                ...n,
                label: stripVendorCopy(n.label),
                hint: stripVendorCopy(n.hint),
                prompt: n.prompt ? stripVendorCopy(n.prompt) : undefined,
              }))
            }
          }
          setLiveExtras(cleanExtras)
        }
        const liveHeadlines = Array.isArray(data.headlines)
          ? data.headlines
          : Array.isArray(data.shadowbroker?.headlines)
            ? data.shadowbroker.headlines
            : Array.isArray(data.aithernet?.headlines)
              ? data.aithernet.headlines
              : null
        if (liveHeadlines) setHeadlines(liveHeadlines)
      })
      .catch(() => { /* offline fallback active */ })
    return () => { cancelled = true }
  }, [activeVerbId])

  const gpuHubs = useMemo<readonly SwarmHubInput[]>(() => {
    const load = Math.min(1, Math.max(0.25, compute.llmInFlight / 6))
    const dynamicAppCount = nativeOsState?.a2uiCount ?? aiWindows.length
    return [
      { id: 'compute_a', x: -1.32, y: 0.78, activity: compute.computePct / 100 },
      { id: 'compute_b', x: 1.32, y: 0.78, activity: voiceListening ? 1.0 : 0.6 },
      { id: 'agents', x: -1.42, y: -0.18, activity: Math.min(1, Math.max(0.35, workSummary.activeCount / 4)) },
      { id: 'earth', x: 1.42, y: -0.18, activity: headlines.length > 0 ? 0.88 : 0.45 },
      { id: 'ai_apps', x: -1.08, y: -0.82, activity: Math.min(1, 0.3 + dynamicAppCount * 0.25) },
      { id: 'voice', x: 1.08, y: -0.82, activity: generatingUi ? 1.0 : load },
    ]
  }, [aiWindows.length, compute, generatingUi, headlines.length, nativeOsState?.a2uiCount, voiceListening, workSummary.activeCount])

  const walked = useMemo(() => {
    const base = walkActivityPath(activeVerb, path, tasks, liveExtras[activeVerb.id] || [])
    const sorted = [...base.ringNodes].sort((a, b) => {
      if (a.kind === 'task' && b.kind !== 'task') return -1
      if (b.kind === 'task' && a.kind !== 'task') return 1
      return (historyScores[b.id] || 0) - (historyScores[a.id] || 0)
    })
    return { ...base, ringNodes: sorted }
  }, [activeVerb, path, tasks, liveExtras, historyScores])

  const orbitNodes = useMemo<ActivityNode[]>(() => {
    const wantTen = isPureBusinessUprize && walked.ringNodes.length >= 10
    const wantSeven =
      !wantTen &&
      activeOsTier === 'fairies' &&
      activeVerb.id === 'platform' &&
      walked.ringNodes.length >= FAIRIES_ORBIT_GEOMETRY.platformRingLimit
    const baseLimit = wantTen ? 10 : wantSeven ? FAIRIES_ORBIT_GEOMETRY.platformRingLimit : 6
    const base = walked.ringNodes.slice(0, baseLimit)
    const apps = wantTen ? [] : activeVerb.rolodexApps.slice(0, 2)
    const seen = new Set(base.map((n) => n.id))
    const merged = [...base]
    for (const a of apps) {
      if (!seen.has(a.id)) merged.push(a)
    }
    return merged.slice(0, wantTen ? 10 : 8)
  }, [walked.ringNodes, activeVerb.id, activeVerb.rolodexApps, activeOsTier, isPureBusinessUprize])

  const orbitCoords = useMemo(
    () => computeOrbitCoords(orbitNodes.length, orbitCx, orbitRx, orbitRy),
    [orbitNodes.length, orbitCx, orbitRx, orbitRy],
  )

  const syncRemainingTopWindowContext = useCallback(
    (
      nextBasic: readonly BasicOsWindow[],
      nextAi: readonly DynamicAiWindow[],
      nextHydra?: readonly {
        key: string
        ownerTier?: 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'
        title: string
        minimized: boolean
        z: number
      }[],
    ) => {
      const hydraPool = nextHydra ?? childHydraWindows
      const topBasic = [...nextBasic]
        .filter((w) => !w.minimized && (w.ownerTier ?? 'uprizeos') === activeOsTier)
        .sort((a, b) => b.z - a.z)[0]
      const topAi = [...nextAi]
        .filter((w) => !w.minimized && (w.ownerTier ?? 'uprizeos') === activeOsTier)
        .sort((a, b) => b.z - a.z)[0]
      const topHydra = [...hydraPool]
        .filter((w) => !w.minimized && (w.ownerTier ?? 'uprizeos') === activeOsTier)
        .sort((a, b) => b.z - a.z)[0]

      const candidates: Array<{ kind: 'os' | 'ai' | 'hydra'; z: number }> = []
      if (topBasic) candidates.push({ kind: 'os', z: topBasic.z })
      if (topAi) candidates.push({ kind: 'ai', z: topAi.z })
      if (topHydra) candidates.push({ kind: 'hydra', z: topHydra.z })
      candidates.sort((a, b) => b.z - a.z)
      const winner = candidates[0]

      if (!winner) {
        setActiveWinRef(null)
        dispatchContextEvent({ type: 'window_clear' })
        return
      }
      if (winner.kind === 'ai' && topAi) {
        setActiveWinRef({ kind: 'ai', id: topAi.id })
        dispatchContextEvent({
          type: 'window_focus',
          window: {
            id: topAi.id,
            title: topAi.title,
            app_id: topAi.verb,
            backend: topAi.htmlSource ? 'html' : topAi.engine === 'mcp-ui' ? 'mcp-ui' : 'a2ui',
          },
        })
      } else if (winner.kind === 'hydra' && topHydra) {
        setActiveWinRef({ kind: 'hydra', id: topHydra.key })
        dispatchContextEvent({
          type: 'window_focus',
          window: { id: `hydra:${topHydra.key}`, title: topHydra.title, app_id: 'occupysaas', backend: 'basic' },
        })
      } else if (topBasic) {
        setActiveWinRef({ kind: 'os', id: topBasic.id })
        dispatchContextEvent({
          type: 'window_focus',
          window: { id: topBasic.id, title: BASIC_TITLES[topBasic.id], app_id: topBasic.id, backend: 'basic' },
        })
      }
    },
    [activeOsTier, childHydraWindows, dispatchContextEvent],
  )

  const showDesktop = useCallback(() => {
    const anyOpen =
      visibleBasicWindows.length > 0 || visibleAiWindows.length > 0 || visibleChildHydraWindows.length > 0
    const nextStaged = anyOpen ? !staged : false
    setStaged(nextStaged)
    setRolodexOpen(false)
    setRadialOpen(false)
    setEarthExpanded(false)
    setWindowSwitcherOpen(false)
    if (nextStaged || !anyOpen) {
      dispatchContextEvent({ type: 'window_clear' })
    } else {
      syncRemainingTopWindowContext(basicWindows, aiWindows, childHydraWindows)
    }
    firePulse()
  }, [
    aiWindows,
    basicWindows,
    childHydraWindows,
    dispatchContextEvent,
    firePulse,
    staged,
    syncRemainingTopWindowContext,
    visibleAiWindows.length,
    visibleBasicWindows.length,
    visibleChildHydraWindows.length,
  ])

  const closeTopWindow = useCallback(() => {
    if (focusedAiWindow) {
      const nextAi = aiWindows.filter((w) => w.id !== focusedAiWindow.id)
      setAiWindows(nextAi)
      syncRemainingTopWindowContext(basicWindows, nextAi, childHydraWindows)
      return
    }
    if (focusedChildHydraWindow) {
      const nextHydra = childHydraWindows.filter((w) => w.key !== focusedChildHydraWindow.key)
      setChildHydraWindows(nextHydra)
      syncRemainingTopWindowContext(basicWindows, aiWindows, nextHydra)
      return
    }
    if (focusedBasicWindow) {
      const nextBasic = basicWindows.filter(
        (w) => !(w.id === focusedBasicWindow.id && (w.ownerTier ?? 'uprizeos') === activeOsTier),
      )
      setBasicWindows(nextBasic)
      syncRemainingTopWindowContext(nextBasic, aiWindows, childHydraWindows)
    }
  }, [
    activeOsTier,
    aiWindows,
    basicWindows,
    childHydraWindows,
    focusedAiWindow,
    focusedBasicWindow,
    focusedChildHydraWindow,
    syncRemainingTopWindowContext,
  ])

  const minimizeTopWindow = useCallback(() => {
    if (focusedAiWindow) {
      const nextAi = aiWindows.map((w) => (w.id === focusedAiWindow.id ? { ...w, minimized: true } : w))
      setAiWindows(nextAi)
      syncRemainingTopWindowContext(basicWindows, nextAi, childHydraWindows)
      return
    }
    if (focusedChildHydraWindow) {
      const nextHydra = childHydraWindows.map((w) =>
        w.key === focusedChildHydraWindow.key ? { ...w, minimized: true } : w,
      )
      setChildHydraWindows(nextHydra)
      syncRemainingTopWindowContext(basicWindows, aiWindows, nextHydra)
      return
    }
    if (focusedBasicWindow) {
      const nextBasic = basicWindows.map((w) =>
        w.id === focusedBasicWindow.id && (w.ownerTier ?? 'uprizeos') === activeOsTier
          ? { ...w, minimized: true }
          : w,
      )
      setBasicWindows(nextBasic)
      syncRemainingTopWindowContext(nextBasic, aiWindows, childHydraWindows)
    }
  }, [
    activeOsTier,
    aiWindows,
    basicWindows,
    childHydraWindows,
    focusedAiWindow,
    focusedBasicWindow,
    focusedChildHydraWindow,
    syncRemainingTopWindowContext,
  ])

  const toggleRolodex = useCallback(
    (force?: boolean) => {
      setRolodexOpen((prev) => {
        const next = force !== undefined ? force : !prev
        if (next) {
          setRadialOpen(false)
          setEarthExpanded(false)
          setBarLane('rolodex')
        } else {
          setBarLane(hasActiveWindow ? 'window' : workspace === 2 ? 'agents' : 'ring')
        }
        return next
      })
      firePulse()
    },
    [firePulse, hasActiveWindow, workspace],
  )

  const toggleCopilot = useCallback(
    (force?: boolean) => {
      setCopilotOpen((prev) => {
        const next = force !== undefined ? force : !prev
        if (next) setBarLane('copilot')
        else if (barLane === 'copilot') {
          setBarLane(hasActiveWindow ? 'window' : workspace === 2 ? 'agents' : 'ring')
        }
        return next
      })
      firePulse()
    },
    [barLane, firePulse, hasActiveWindow, workspace],
  )

  const toggleExtensions = useCallback(
    (force?: boolean) => {
      setExtensionsOpen((prev) => {
        const next = force !== undefined ? force : !prev
        if (next) {
          setRolodexOpen(false)
          setRadialOpen(false)
          setEarthExpanded(false)
        }
        return next
      })
      firePulse()
    },
    [firePulse],
  )

  const toggleBrain = useCallback(
    (force?: boolean) => {
      setBrainOpen((prev) => {
        const next = force !== undefined ? force : !prev
        if (next) {
          setCopilotOpen(false)
          setRolodexOpen(false)
          setRadialOpen(false)
          setEarthExpanded(false)
        }
        return next
      })
      firePulse()
    },
    [firePulse],
  )

  // Hydrate persisted shellMode (`localStorage`) + `?mode=hydra|hydra-desk|workos|zen|workspace|power`, and persist changes
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const qs = new URLSearchParams(window.location.search)
      const qSlug = (qs.get('workspace') || qs.get('project') || qs.get('slug') || qs.get('org') || '').trim().toLowerCase()
      const qApi = (qs.get('openaw_api') || '').trim()
      if (qSlug || qApi) {
        const ctx = setOpenawContext({ ...(qSlug ? { slug: qSlug } : {}), ...(qApi ? { apiBase: qApi } : {}) })
        if (ctx.slug) setHydraOrg(ctx.slug)
      } else {
        setOpenawContext({ slug: 'openaw' })
      }
      const qTier = (qs.get('tier') || '').trim().toLowerCase()
      const qMode = (qs.get('mode') || '').trim().toLowerCase()
      const qScene = (qs.get('scene') || '').trim().toLowerCase()
      const qPrompt = (qs.get('q') || qs.get('prompt') || '').trim()
      const qSpecialist = (qs.get('specialist') || '').trim().toLowerCase()
      const qFrom = (qs.get('from') || '').trim().toLowerCase()
      const isFairiesHost = window.location.hostname.toLowerCase().includes('fairies.space')
      if (qPrompt || qSpecialist || qFrom) {
        setFairiesContext({
          ...(qPrompt ? { q: qPrompt } : {}),
          ...(qSpecialist ? { specialist: qSpecialist } : {}),
          ...(qFrom ? { from: qFrom } : {}),
        })
      }
      if (qPrompt) setPromptInput(qPrompt)
      const qpTheme = (qs.get('theme') || qs.get('appearance') || '').trim().toLowerCase()
      const qpSurface = (qs.get('surface') || '').trim().toLowerCase()
      const qpAccent = (qs.get('accent') || '').trim().toLowerCase()
      const resolveInitialAppearance = (resolvedTier: 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'): ThemePaletteId => {
        if (resolvedTier === 'hearth') return 'hearth'
        if (qpTheme.startsWith('light') || qpTheme === 'daylight' || qpSurface === 'papyrus' || qpSurface === 'white') {
          return 'daylight'
        }
        const stripHearth = (p: ThemePaletteId): ThemePaletteId => (p === 'hearth' ? 'aither' : p)
        if (qpAccent && (!qpTheme || qpTheme === 'dark' || qpTheme === 'dark-obsidian' || qpTheme === 'dark-grey')) {
          return stripHearth(normalizeThemePalette(qpAccent))
        }
        if (qpTheme) return stripHearth(normalizeThemePalette(qpTheme))
        if (qpAccent) return stripHearth(normalizeThemePalette(qpAccent))
        try {
          const saved = window.localStorage.getItem('uprizeos:appearance:v2')
          if (saved) return stripHearth(normalizeThemePalette(saved))
        } catch { /* ignore */ }
        return 'aither'
      }
      let nextTier: 'hearth' | 'aitheros' | 'uprizeos' | 'fairies' = 'uprizeos'
      if (qTier === 'hearth' || qTier === 'homeos' || qMode === 'hearth' || qMode === 'homeos') {
        nextTier = 'hearth'
        setActiveOsTier('hearth')
        setShellMode('workspace')
      } else if (qTier === 'aitheros' || qMode === 'aitheros') {
        nextTier = 'aitheros'
        setActiveOsTier('aitheros')
        setShellMode('workspace')
      } else if (qTier === 'fairies' || qMode === 'fairies') {
        nextTier = 'fairies'
        setActiveOsTier('fairies')
        setShellMode('workspace')
      } else if (qTier === 'uprizeos') {
        nextTier = 'uprizeos'
        setActiveOsTier('uprizeos')
        setShellMode(qMode === 'zen' ? 'zen' : 'hydra')
      } else if (!qTier && !qMode && (isFairiesHost || qFrom === 'a30')) {
        nextTier = 'fairies'
        setActiveOsTier('fairies')
        setShellMode('workspace')
      } else {
        const savedTier = (window.localStorage.getItem(ACTIVE_TIER_STORAGE_KEY) || '').trim().toLowerCase()
        if (savedTier === 'hearth' || savedTier === 'aitheros' || savedTier === 'uprizeos' || savedTier === 'fairies') {
          nextTier = savedTier
          setActiveOsTier(savedTier)
          if (savedTier === 'uprizeos') setShellMode('hydra')
          else setShellMode('workspace')
        }
      }
      if (qMode === 'hydra' || qMode === 'hydra-desk' || qMode === 'workos' || qScene === 'hydra-desk' || qScene === 'hydra_desk' || qScene === 'workos-mode' || qScene === 'workos_mode') {
        nextTier = 'uprizeos'
      }
      const initApp = resolveInitialAppearance(nextTier)
      document.documentElement.dataset.appearance = initApp
      document.documentElement.dataset.osTier = nextTier
      setAppearance(initApp)
      if (qMode === 'hydra' || qMode === 'hydra-desk' || qMode === 'workos') {
        setActiveOsTier('uprizeos')
        setShellMode('hydra')
      } else if (qMode === 'zen') {
        setShellMode('zen')
      } else if ((qMode === 'workspace' || qMode === 'power') && qTier !== 'uprizeos') {
        setShellMode(qMode)
      } else if (qScene === 'hydra-desk' || qScene === 'hydra_desk' || qScene === 'workos-mode' || qScene === 'workos_mode') {
        setActiveOsTier('uprizeos')
        setShellMode('hydra')
      } else if (qTier === 'aitheros') {
        const saved = (window.localStorage.getItem(SHELL_MODE_STORAGE_KEY) || '').trim().toLowerCase()
        if (saved === 'zen' || saved === 'workspace' || saved === 'power') {
          setShellMode(saved)
        }
      }
      const qWs = (qs.get('ws') || qs.get('workspace_id') || '').trim()
      if (qSpecialist === 'swarms' || qSpecialist === 'swarm' || qWs === '2') {
        setWorkspace(2)
      } else if (
        (qSpecialist === 'neuralnet' || qSpecialist === 'universe' || qSpecialist === 'pulse' || qWs === '4') &&
        nextTier === 'fairies'
      ) {
        setWorkspace(4)
      } else if ((qSpecialist === 'earth' || qSpecialist === 'osint' || qSpecialist === 'osint_earth' || qWs === '3') && nextTier === 'fairies') {
        setEarthExpanded(true)
      } else if (qSpecialist === 'fabric' || qSpecialist === 'models' || qSpecialist === 'mesh') {
        setActiveVerbId(qSpecialist)
      }
    } catch { /* ignore storage errors */ }
    setShellModeHydrated(true)
  }, [])

  useEffect(() => {
    if (!shellModeHydrated || typeof window === 'undefined') return
    try {
      window.localStorage.setItem(ACTIVE_TIER_STORAGE_KEY, activeOsTier)
    } catch { /* ignore storage errors */ }
  }, [activeOsTier, shellModeHydrated])

  useEffect(() => {
    if (!shellModeHydrated || typeof window === 'undefined') return
    try {
      window.localStorage.setItem(SHELL_MODE_STORAGE_KEY, shellMode)
    } catch { /* ignore storage errors */ }
  }, [shellMode, shellModeHydrated])

  // Keep live Morning Brief T1/T2 badge fresh when in Hydra Desk mode and loopback bridge is reachable
  useEffect(() => {
    if (shellMode !== 'hydra' || !isPlatformBridgeAvailable()) return
    let cancelled = false
    void getHydraOpsBrief(hydraOrg).then((res) => {
      if (cancelled || !res.ok || !res.data?.ok) return
      setHydraBriefCounts({
        t1: (res.data.t1_brief_cards || []).filter((c) => c.status === 'pending').length,
        t2: (res.data.t2_decision_cards || []).filter((c) => c.status === 'pending').length,
      })
    })
    return () => {
      cancelled = true
    }
  }, [shellMode, hydraOrg])

  // Allow native scene triggers (`awnix-uprize-desktop --scene brain|search|research|graph|browse|mcp-ui|extensions|salescompel|zeroauthy|hydra-desk|workos-mode`) & `?open=...`
  useEffect(() => {
    const openPanel = (raw: string) => {
      const k = raw.trim().toLowerCase()
      const sceneOrg =
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('org') : null
      const hydraRoute = resolveHydraSceneRoute(k, sceneOrg)
      if (hydraRoute) {
        setHydraOrg(hydraRoute.org)
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        setOnboardingOpen(false)
        if (hydraRoute.kind === 'hydra_desk') {
          setEarthExpanded(false)
          setXrHudOpen(false)
          setShellMode('hydra')
          return
        }
        if (hydraRoute.kind === 'a2a_studio') {
          setA2aLaunchCmd({ nonce: Date.now(), tab: hydraRoute.tab, org: hydraRoute.org })
          openBasicWindow('a2a_studio')
          return
        }
        setOccupySaasLaunchCmd({ nonce: Date.now(), tab: hydraRoute.tab, org: hydraRoute.org })
        openBasicWindow('occupysaas')
        return
      }
      if (k === 'brain' || k === 'nexus' || k === 'memory') {
        setBrainTab('memory')
        setBrainOpen(true)
        setMcpUiOpen(false)
        setCopilotOpen(false)
        setRolodexOpen(false)
        setRadialOpen(false)
        setEarthExpanded(false)
      } else if (k === 'search' || k === 'research' || k === 'graph' || k === 'browse') {
        setBrainTab(k as BrainDrawerTab)
        setBrainOpen(true)
        setMcpUiOpen(false)
        setCopilotOpen(false)
        setRolodexOpen(false)
        setRadialOpen(false)
        setEarthExpanded(false)
      } else if (k === 'skydive') {
        setWorkspace(2)
        setMcpUiOpen(true)
        setBrainOpen(false)
        setExtensionsOpen(false)
        setCopilotOpen(false)
        setRolodexOpen(false)
        setRadialOpen(false)
        setEarthExpanded(false)
      } else if (k === 'extensions' || k === 'shop') {
        setExtensionsTab('packs')
        setExtensionsOpen(true)
        setMcpUiOpen(false)
        setRolodexOpen(false)
        setRadialOpen(false)
        setEarthExpanded(false)
      } else if (k === 'backends' || k === 'backend' || k === 'routing') {
        setExtensionsTab('backends')
        setExtensionsOpen(true)
        setBrainOpen(false)
        setMcpUiOpen(false)
        setCopilotOpen(false)
        setRolodexOpen(false)
        setRadialOpen(false)
        setEarthExpanded(false)
      } else if (k === 'models') {
        setExtensionsTab('models')
        setExtensionsOpen(true)
        setBrainOpen(false)
        setMcpUiOpen(false)
        setRolodexOpen(false)
        setRadialOpen(false)
        setEarthExpanded(false)
      } else if (k === 'salescompel' || k === 'crm') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        openBasicWindow('salescompel')
      } else if (k === 'zeroauthy') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        openBasicWindow('zeroauthy')
      } else if (k === 'openaw' || k === 'openaw-commons' || k === 'commons') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        openBasicWindow('openaw')
      } else if (k === 'files' || k === 'terminal' || k === 'browser' || k === 'settings') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        openBasicWindow(k)
      } else if (k === 'proton' || k === 'proton-suite') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        openBasicWindow('proton')
      } else if (k === 'workos' || k === 'enterprise' || k === 'enterprise-identity' || k === 'trust' || k === 'iam' || k === 'audit') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        openBasicWindow('workos')
      } else if (k === 'occupysaas' || k === 'suite' || k === 'business-suite' || k === 'gidora' || k === 'signxline' || k === 'sophidora' || k === 'servidora' || k === 'deploy') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        openBasicWindow('occupysaas')
      } else if (k === 'server' || k === 'server-manager' || k === 'server_manager' || k === 'roles' || k === 'blueprints' || k === 'ingress' || k === 'domain' || k === 'patches' || k === 'awpatch') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        setOnboardingOpen(false)
        if (k === 'roles' || k === 'blueprints' || k === 'ingress' || k === 'domain' || k === 'patches') {
          setServerLaunchCmd({ nonce: Date.now(), tab: k })
        } else if (k === 'awpatch') {
          setServerLaunchCmd({ nonce: Date.now(), tab: 'patches', patchAction: 'status' })
        }
        openBasicWindow('server_manager')
      } else if (k === 'platform_command' || k === 'platform' || k === 'software-factory' || k === 'software_factory' || k === 'research-engine' || k === 'research_engine' || k === 'personas' || k === 'silicon') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        setOnboardingOpen(false)
        const tab: FairiesPlatformTab =
          k === 'research-engine' || k === 'research_engine'
            ? 'research'
            : k === 'personas'
              ? 'personas'
              : k === 'silicon'
                ? 'silicon'
                : 'software'
        openFairiesPlatformCommand(tab)
      } else if (k === 'neuralnet' || k === 'neural-net' || k === 'neural_net' || k === 'universe' || k === 'aithernet-universe' || k === 'pulse') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        setOnboardingOpen(false)
        setActiveOsTier('fairies')
        setShellMode('workspace')
        setWorkspace(4)
      } else if (k === 'connect' || k === 'connect_workspace' || k === 'connect-workspace' || k === 'connect-stack' || k === 'connect-harnesses' || k === 'connect-mcp' || k === 'connect-local' || k === 'connect-agents' || k === 'byo-mcp') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        setOnboardingOpen(false)
        const tab: ConnectWorkspaceTab =
          k === 'connect-harnesses'
            ? 'harnesses'
            : k === 'connect-mcp' || k === 'byo-mcp'
              ? 'remote_mcp'
              : k === 'connect-local'
                ? 'local_mcp'
                : k === 'connect-agents'
                  ? 'external_agents'
                  : 'aither_stack'
        openConnectWorkspace(tab)
      } else if (k === 'server-oobe' || k === 'server_oobe' || k === 'server-setup') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setMcpUiOpen(false)
        setOnboardingOpen(false)
        setServerOobeOpen(true)
      } else if (k === 'close-drawers' || k === 'close') {
        setBrainOpen(false)
        setExtensionsOpen(false)
        setCopilotOpen(false)
        setMcpUiOpen(false)
        setXrHudOpen(false)
        setOnboardingOpen(false)
        setServerOobeOpen(false)
      }
    }
    if (typeof window !== 'undefined') {
      const qs = new URLSearchParams(window.location.search)
      const sceneParam = qs.get('scene')
      const openParam = qs.get('open')
      const appParam = qs.get('app')
      if (sceneParam) openPanel(sceneParam)
      if (openParam) openPanel(openParam)
      if (appParam) openPanel(appParam)
    }
    return subscribeNativeScene(openPanel)
  }, [openBasicWindow, openConnectWorkspace, openFairiesPlatformCommand])

  const launchRolodexItem = useCallback(
    (item: RolodexItem) => {
      setRolodexOpen(false)
      if (item.target === 'dynamic:notes') {
        void spawnOrUpdateDynamicUi('Open a clean personal notes, checklist, and quick-capture workspace', { verb: 'create' })
        return
      }
      if (item.kind === 'app') {
        const t = item.target.toLowerCase()
        if (t === 'copilot') { toggleCopilot(true); return }
        if (t === 'extensions' || t === 'shop') { toggleExtensions(true); return }
        if (t === 'brain' || t === 'nexus') { toggleBrain(true); return }
        if (t === 'agents' || t === 'beadspace') { selectWorkspace(2); return }
        if (t === 'earth' || t === 'shadowbroker') { setEarthExpanded(true); return }
        if (t === 'browser' || t === 'aitherbrowser') { openBasicWindow('browser'); return }
        if (t === 'terminal') { openBasicWindow('terminal'); return }
        if (t === 'files' || t === 'aitherone') { openBasicWindow('files'); return }
        if (t === 'zeroauthy') { openBasicWindow('zeroauthy'); return }
        if (t === 'salescompel' || t === 'crm') { openBasicWindow('salescompel'); return }
        if (t === 'proton' || t === 'proton-suite') { openBasicWindow('proton'); return }
        if (t === 'workos' || t === 'enterprise' || t === 'enterprise-identity' || t === 'trust') { openBasicWindow('workos'); return }
        if (t === 'occupysaas' || t === 'suite' || t === 'gidora' || t === 'signxline' || t === 'sophidora' || t === 'servidora' || t === 'serenehr' || t === 'whisperwell' || t === 'greetwell' || t === 'datawell') {
          if (t === 'serenehr' || t === 'whisperwell' || t === 'greetwell' || t === 'datawell' || t === 'gidora' || t === 'signxline' || t === 'sophidora' || t === 'servidora') {
            setOccupySaasLaunchCmd({ nonce: Date.now(), tab: t })
          }
          openBasicWindow('occupysaas')
          return
        }
        if (t === 'a2a_studio' || t === 'a2a' || t === 'mcp-ui' || t === 'hydra') {
          setA2aLaunchCmd({ nonce: Date.now(), tab: t === 'mcp-ui' ? 'mcp' : t === 'hydra' ? 'hydra' : 'a2a' })
          openBasicWindow('a2a_studio')
          return
        }
        if (t === 'platform_command' || t === 'platform' || t === 'software-factory' || t === 'research-engine') {
          openFairiesPlatformCommand(t === 'research-engine' ? 'research' : 'software')
          return
        }
        if (t === 'connect_workspace' || t === 'connect') {
          openConnectWorkspace('aither_stack')
          return
        }
        if (t === 'server_manager' || t === 'server-manager' || t === 'server') { openBasicWindow('server_manager'); return }
        if (t === 'settings') { openBasicWindow('settings'); return }
        void spawnOrUpdateDynamicUi(`Generate an interactive workspace for ${item.title}`, { verb: 'create' })
        return
      }
      openBasicWindow('browser', item.target)
      pushDispatch('ROLODEX', `Opened ${item.title}`)
    },
    [openBasicWindow, openConnectWorkspace, openFairiesPlatformCommand, pushDispatch, selectWorkspace, spawnOrUpdateDynamicUi, toggleBrain, toggleCopilot, toggleExtensions],
  )

  const selectVerb = useCallback(
    (verbId: string) => {
      setActiveVerbId(verbId)
      setPath([])
      setFocusIdx(0)
      setFieldOnly(false)
      setRolodexOpen(false)
      setSceneId(VERB_TO_PARTICLE_SCENE[verbId] ?? 0)
      setPulseNonce((n) => n + 1)
      dispatchContextEvent({ type: 'verb', verb: verbId })
      if (verbId === 'locate') {
        setWorkspace(3)
        setEarthExpanded(true)
      } else {
        setWorkspace(1)
        setEarthExpanded(false)
        if (visibleBasicWindows.length > 0 || visibleAiWindows.length > 0) setStaged(true)
        setBarLane('ring')
        setRingSubIdx(0)
      }
    },
    [dispatchContextEvent, visibleAiWindows.length, visibleBasicWindows.length],
  )

  const popRing = useCallback(() => {
    setPath((prev) => (prev.length > 0 ? prev.slice(0, -1) : prev))
    setFocusIdx(0)
  }, [])

  const cycleDensity = useCallback(() => {
    setDensity((cur) => {
      const idx = DENSITY_STEPS.findIndex((s) => s.value === cur)
      return DENSITY_STEPS[(idx + 1) % DENSITY_STEPS.length].value
    })
    firePulse()
  }, [firePulse])

  const cycleScene = useCallback(() => {
    setSceneId((s) => (((s + 1) % PARTICLE_SCENES.length) as AetherSceneId))
    firePulse()
  }, [firePulse])

  const openTaskComposer = useCallback(() => {
    setShowTaskBar(true)
    setTimeout(() => taskRef.current?.focus(), 30)
  }, [])

  const triggerNode = useCallback(
    (node: ActivityNode) => {
      setHistoryScores((prev) => ({ ...prev, [node.id]: (prev[node.id] || 0) + 1 }))
      if (node.children && node.children.length > 0) {
        setPath((prev) => [...prev, node.id])
        setFocusIdx(0)
        firePulse()
        return
      }
      if (node.id === 'biz_cmd_brief' || node.id === 'biz_cmd_decisions') {
        setA2aLaunchCmd({ nonce: Date.now(), tab: 'hydra', org: hydraOrg })
        openBasicWindow('a2a_studio')
        pushDispatch('HYDRA', `Opened ${node.label}`)
        return
      }
      if (node.id === 'biz_cmd_a2a') {
        setA2aLaunchCmd({ nonce: Date.now(), tab: 'a2a', org: hydraOrg })
        openBasicWindow('a2a_studio')
        pushDispatch('HYDRA', 'Opened A2A · MCP Studio')
        return
      }
      if (node.id === 'biz_cmd_server' || node.id === 'biz_dep_roles') {
        setServerLaunchCmd({ nonce: Date.now(), tab: 'roles' })
        openBasicWindow('server_manager')
        pushDispatch('SERVER', `Opened ${node.label}`)
        return
      }
      if (node.id === 'biz_dep_blueprints') {
        setServerLaunchCmd({ nonce: Date.now(), tab: 'blueprints' })
        openBasicWindow('server_manager')
        return
      }
      if (node.id === 'biz_dep_ingress') {
        setServerLaunchCmd({ nonce: Date.now(), tab: 'ingress' })
        openBasicWindow('server_manager')
        return
      }
      if (node.id === 'biz_sec_patch') {
        setServerLaunchCmd({ nonce: Date.now(), tab: 'patches' })
        openBasicWindow('server_manager')
        return
      }
      if (node.id === 'biz_cmd_hydra') {
        setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'suite', org: hydraOrg })
        openBasicWindow('occupysaas')
        return
      }
      if (node.id === 'biz_rev_crm' || node.id === 'biz_h10_salescompel') {
        openBasicWindow('salescompel')
        return
      }
      if (node.id === 'biz_ppl_sso' || node.id === 'biz_h10_zeroauthy') {
        openBasicWindow('zeroauthy')
        return
      }
      if (node.id === 'biz_doc_brain') {
        setBrainTab('memory')
        toggleBrain(true)
        return
      }
      const hydraTabById: Record<string, 'signxline' | 'greetwell' | 'servidora' | 'gidora' | 'sophidora' | 'datawell' | 'serenehr' | 'whisperwell'> = {
        biz_h10_signxline: 'signxline',
        biz_rev_sign: 'signxline',
        biz_doc_contracts: 'signxline',
        biz_h10_greetwell: 'greetwell',
        biz_rev_greet: 'greetwell',
        biz_h10_servidora: 'servidora',
        biz_ops_servidora: 'servidora',
        biz_h10_gidora: 'gidora',
        biz_ops_gidora: 'gidora',
        biz_h10_sophidora: 'sophidora',
        biz_ops_sophidora: 'sophidora',
        biz_h10_datawell: 'datawell',
        biz_ops_datawell: 'datawell',
        biz_h10_serenehr: 'serenehr',
        biz_ppl_hr: 'serenehr',
        biz_h10_whisperwell: 'whisperwell',
        biz_ppl_chat: 'whisperwell',
      }
      if (hydraTabById[node.id]) {
        setOccupySaasLaunchCmd({ nonce: Date.now(), tab: hydraTabById[node.id], org: hydraOrg })
        openBasicWindow('occupysaas')
        pushDispatch('HYDRA', `Opened ${node.label}`)
        return
      }
      if (node.id === 'fairies_cmd_software' || node.id === 'fairies_swarm_fusion' || node.id === 'fairies_swarm_bench') {
        openFairiesPlatformCommand('software')
        return
      }
      if (node.id === 'fairies_cmd_research') {
        openFairiesPlatformCommand('research')
        return
      }
      if (node.id === 'fairies_cmd_personas') {
        openFairiesPlatformCommand('personas')
        return
      }
      if (node.id === 'fairies_cmd_silicon' || node.id === 'fairies_fab_5090' || node.id === 'fairies_fab_spark' || node.id === 'fairies_fab_3fs' || node.id === 'fairies_fab_gateway') {
        openFairiesPlatformCommand('silicon')
        return
      }
      if (node.id === 'fairies_a30_open' || node.id === 'fairies_mesh_a30') {
        const qs = new URLSearchParams({ embed: '1', from: 'fairies', workspace: hydraOrg })
        if (fairiesContext.q) qs.set('q', fairiesContext.q)
        spawnMcpUiWindow(`https://a30.sh/?${qs.toString()}`, 'a30.sh A2A')
        return
      }
      if (node.id === 'fairies_neuralnet_universe') {
        selectWorkspace(4)
        return
      }
      if (node.id === 'fairies_swarm_beadspace') {
        selectWorkspace(2)
        return
      }
      if (node.id === 'fairies_swarm_mcp') {
        setA2aLaunchCmd({ nonce: Date.now(), tab: 'mcp', org: hydraOrg })
        openBasicWindow('a2a_studio')
        return
      }
      if (node.id === 'fairies_mesh_server') {
        setServerLaunchCmd({ nonce: Date.now(), tab: 'roles' })
        openBasicWindow('server_manager')
        return
      }
      if (node.id === 'fairies_models_backends') {
        setExtensionsTab('backends')
        toggleExtensions(true)
        return
      }
      if (node.id === 'fairies_earth_expand' || node.appId === 'shadowbroker' || node.id.startsWith('sb_news_') || node.id.startsWith('sb_geo_')) {
        if (activeOsTier === 'fairies') setEarthExpanded(true)
        return
      }
      if (node.kind === 'app' && node.appId) {
        if (node.appId === 'aitherbrowser') { openBasicWindow('browser'); return }
        if (node.appId === 'terminal') { openBasicWindow('terminal'); return }
        if (node.appId === 'aitherone') { openBasicWindow('files'); return }
        if (node.appId === 'settings') { openBasicWindow('settings'); return }
      }
      if (node.kind === 'url' && node.url) {
        openBasicWindow('browser', node.url)
        pushDispatch(activeVerb.label.toUpperCase(), `Opened ${node.label}`)
        return
      }
      const prompt = node.prompt || `${activeVerb.label}: ${node.label}`
      void spawnOrUpdateDynamicUi(prompt, { verb: activeVerb.id })
    },
    [activeOsTier, activeVerb.id, activeVerb.label, fairiesContext.q, firePulse, hydraOrg, openBasicWindow, openFairiesPlatformCommand, pushDispatch, selectWorkspace, spawnMcpUiWindow, spawnOrUpdateDynamicUi, toggleBrain, toggleExtensions],
  )

  const slotRunnerRef = useRef<(idx: number) => void>(() => {})
  const flipBarHorizontalRef = useRef<(delta: -1 | 1) => void>(() => {})
  const flipBarVerticalRef = useRef<(delta: -1 | 1) => void>(() => {})
  const handleSwitchStageRef = useRef<(target: ProgressionStageId) => Promise<void>>(async () => {})
  const executeUtteranceRef = useRef<(rawText: string, source: 'voice' | 'keyboard') => void>(() => {})
  const dispatchDriveRef = useRef<(action: 'drive' | 'guide' | 'voice' | 'toggle' | 'stop', prompt?: string) => Promise<boolean>>(async () => false)
  const executeXrRef = useRef<(action: string, payload?: Record<string, unknown>) => void>(() => {})
  const spreadArcRef = useRef<() => void>(() => {})

  const executeUtterance = useCallback(
    (rawText: string, source: 'voice' | 'keyboard') => {
      const q = rawText.trim()
      if (!q) return
      const intent = parseShellCommand(q)

      switch (intent.kind) {
        case 'open_app':
          openBasicWindow(intent.appId)
          pushDispatch(source.toUpperCase(), `Opened ${intent.label}`)
          speakShortReply(`Opening ${intent.label}`, ttsEnabled)
          return
        case 'open_url':
          openBasicWindow('browser', intent.url)
          pushDispatch(source.toUpperCase(), `Opened ${intent.label}`)
          void speakReplyWithFallback(`Opening ${intent.label}`, ttsEnabled)
          return
        case 'open_mcp_ui':
          spawnMcpUiWindow(intent.url, intent.title)
          return
        case 'workspace':
          selectWorkspace(intent.index)
          pushDispatch(source.toUpperCase(), `Workspace ${intent.index}`)
          return
        case 'toggle_overlay':
          if (intent.overlay === 'earth') setEarthExpanded(intent.force ?? true)
          if (intent.overlay === 'rolodex') toggleRolodex(intent.force)
          if (intent.overlay === 'radial') setRadialOpen(intent.force ?? true)
          if (intent.overlay === 'copilot') toggleCopilot(intent.force)
          if (intent.overlay === 'onboarding') openOnboarding(intent.tab || 'tour')
          if (intent.overlay === 'extensions') {
            setExtensionsTab('packs')
            toggleExtensions(intent.force ?? true)
          }
          if (intent.overlay === 'backends') {
            setExtensionsTab('backends')
            toggleExtensions(intent.force ?? true)
          }
          if (intent.overlay === 'brain') toggleBrain(intent.force ?? true)
          if (intent.overlay === 'xr') setXrHudOpen(intent.force ?? true)
          pushDispatch(source.toUpperCase(), `Opened ${intent.overlay}`)
          return
        case 'window_action':
          if (intent.action === 'show_desktop') showDesktop()
          else if (intent.action === 'close') closeTopWindow()
          else if (intent.action === 'maximize') {
            if (focusedAiWindow) {
              setAiWindows((p) => p.map((w) => (w.id === focusedAiWindow.id ? { ...w, maximized: !w.maximized } : w)))
            } else if (focusedBasicWindow) {
              setBasicWindows((p) => p.map((w) => (w.id === focusedBasicWindow.id ? { ...w, maximized: !w.maximized } : w)))
            }
          } else if (intent.action === 'minimize') {
            minimizeTopWindow()
          }
          pushDispatch(source.toUpperCase(), intent.action.replace('_', ' '))
          return
        case 'focus_agent':
          setWorkspace(2)
          setAgentFilter(intent.agent ? normalizeAgentRole(intent.agent) : null)
          pushDispatch('AGENTS', intent.agent ? `Focused @${normalizeAgentRole(intent.agent)}` : 'All agents')
          return
        case 'swarm':
          setWorkspace(1)
          if (intent.action === 'density_1m') setDensity(1048576)
          else if (intent.action === 'density_524k') setDensity(524288)
          else if (intent.action === 'density_262k') setDensity(262144)
          else if (intent.action === 'morph') cycleScene()
          else if (intent.action === 'sculpt') setFieldOnly((v) => !v)
          firePulse()
          pushDispatch('SWARM', intent.action)
          return
        case 'shell_mode':
          setShellMode(intent.mode)
          if (intent.mode === 'hydra') {
            setEarthExpanded(false)
            setXrHudOpen(false)
            setExtensionsOpen(false)
            setOnboardingOpen(false)
          }
          pushDispatch(
            'MODE',
            intent.mode === 'hydra'
              ? 'Entered Hydra Desk · Pure Business 10-Headed Hydra Mode'
              : `Switched to ${intent.mode} mode`,
          )
          speakShortReply(
            intent.mode === 'hydra' ? 'Hydra Desk mode active' : `${intent.mode} mode`,
            ttsEnabled,
          )
          return
        case 'pin_task': {
          const created: ActivityTask = {
            id: `task_${Date.now()}`,
            title: intent.title,
            verb: activeVerb.id,
            done: false,
            createdAt: Date.now(),
          }
          setTasks((prev) => [created, ...prev])
          pushDispatch('TASK', `Pinned: ${intent.title}`)
          speakShortReply(`Pinned ${intent.title}`, ttsEnabled)
          return
        }
        case 'trigger_slot':
          slotRunnerRef.current(intent.index)
          return
        case 'select_verb':
          selectVerb(intent.verbId)
          return
        case 'os_control': {
          dispatchContextEvent({ type: 'step', kind: 'voice', summary: `${intent.label}: ${q.slice(0, 60)}` })
          void applyOsControlWithReadBack({
            control_id: intent.controlId,
            params: intent.params,
            utterance: q,
            tier: contextEnvelopeRef.current.os_tier,
            source: source === 'voice' ? 'voice' : 'keyboard',
          }).then((res) => {
            if (res.ok && res.read_back_match) {
              if (intent.controlId === 'ui.reduce_motion.set' && typeof document !== 'undefined') {
                document.documentElement.dataset.reduceMotion = intent.params.enabled ? 'true' : 'false'
              } else if (intent.controlId === 'display.xr.toggle') {
                updateXrOptics({ enabled: Boolean(res.verified_state.xr_enabled) })
              } else if (intent.controlId === 'voice.tts.set') {
                setTtsEnabled(Boolean(res.verified_state.tts_enabled))
              }
              pushDispatch('OS CTRL', `${res.spoken_reply} (${res.via} · ${res.receipt_id})`)
              void speakReplyWithFallback(res.spoken_reply, ttsEnabled)
            } else {
              pushDispatch('OS CTRL ERR', res.error || `${intent.controlId} failed read-back`)
              void speakReplyWithFallback(res.error || res.spoken_reply, ttsEnabled)
            }
          })
          return
        }
        case 'os_tier': {
          void applyOsControlWithReadBack({
            control_id: 'os.tier',
            params: { tier: intent.tier },
            utterance: q,
            tier: intent.tier,
            source: source === 'voice' ? 'voice' : 'keyboard',
          }).then((res) => {
            if (res.ok && res.read_back_match) {
              dispatchContextEvent({ type: 'os_tier', os_tier: intent.tier })
              pushDispatch('TIER', `${res.spoken_reply} (${res.via} · ${res.receipt_id})`)
              if (intent.tier !== 'uprizeos') {
                void handleSwitchStageRef.current(intent.tier)
              }
              void speakReplyWithFallback(`Tier ${intent.tier}`, ttsEnabled)
            } else {
              pushDispatch('TIER ERR', res.error || `Tier ${intent.tier} failed read-back`)
              void speakReplyWithFallback(res.error || res.spoken_reply, ttsEnabled)
            }
          })
          return
        }
        case 'action_bar': {
          if (intent.op === 'select_lane' && intent.lane) {
            setBarLane(intent.lane)
            pushDispatch('BAR', `Switched Action Bar to ${intent.lane.toUpperCase()}`)
          } else if (intent.op === 'next_lane') {
            flipBarHorizontalRef.current(1)
            pushDispatch('BAR', 'Next Action Bar lane')
          } else if (intent.op === 'prev_lane') {
            flipBarHorizontalRef.current(-1)
            pushDispatch('BAR', 'Previous Action Bar lane')
          } else if (intent.op === 'next_deck') {
            flipBarVerticalRef.current(1)
            pushDispatch('BAR', 'Next sub-deck')
          } else if (intent.op === 'prev_deck') {
            flipBarVerticalRef.current(-1)
            pushDispatch('BAR', 'Previous sub-deck')
          }
          firePulse()
          return
        }
        case 'context_op': {
          if (intent.op === 'pin') {
            dispatchContextEvent({ type: 'pin', freeze: true })
            pushDispatch('CONTEXT', `Pinned ${contextEnvelopeRef.current.active_window.title}`)
            void speakReplyWithFallback('Context pinned', ttsEnabled)
          } else if (intent.op === 'unpin') {
            dispatchContextEvent({ type: 'unpin' })
            pushDispatch('CONTEXT', 'Unpinned context')
            void speakReplyWithFallback('Context unpinned', ttsEnabled)
          } else if (intent.op === 'clear') {
            dispatchContextEvent({ type: 'clear', reset_pins: true })
            pushDispatch('CONTEXT', 'Context envelope reset')
            void speakReplyWithFallback('Context cleared', ttsEnabled)
          } else if (intent.op === 'scope' && intent.target) {
            dispatchContextEvent({ type: 'pin', note: intent.target, freeze: true })
            pushDispatch('CONTEXT', `Scoped: ${intent.target.slice(0, 48)}`)
            void speakReplyWithFallback('Context scoped', ttsEnabled)
          } else {
            const c = contextEnvelopeRef.current
            pushDispatch('CONTEXT', `${c.active_window.title} · ${c.recent_steps.length}/6 steps · ${c.privacy_tier}`)
            setBarLane('context')
          }
          return
        }
        case 'model_switch': {
          if (intent.routingMode) {
            const mode = intent.routingMode as 'local_only' | 'local_first' | 'hybrid_fusion' | 'cloud_primary'
            void applyOsControlWithReadBack({
              control_id: 'model.routing_mode',
              params: { routing_mode: mode },
              utterance: q,
              source: source === 'voice' ? 'voice' : 'keyboard',
            }).then((res) => {
              if (res.ok && res.read_back_match) {
                pushDispatch('MODEL', `${res.spoken_reply} (${res.via} · ${res.receipt_id})`)
                void speakReplyWithFallback(res.spoken_reply, ttsEnabled)
                setBackendSnap((prev) => ({ ...(prev || {}), routing_mode: mode }))
                if (isPlatformBridgeAvailable()) {
                  void listBackends(false).then((r) => {
                    if (r.ok && r.data) setBackendSnap(r.data)
                  })
                }
              } else {
                pushDispatch('MODEL ERR', res.error || res.spoken_reply)
                void speakReplyWithFallback(res.error || res.spoken_reply, ttsEnabled)
              }
            })
          } else if (intent.posture) {
            void applyOsControlWithReadBack({
              control_id: 'model.posture',
              params: { posture: intent.posture },
              utterance: q,
              source: source === 'voice' ? 'voice' : 'keyboard',
            }).then((res) => {
              if (res.ok && res.read_back_match) {
                pushDispatch('POSTURE', `${res.spoken_reply} (${res.via} · ${res.receipt_id})`)
                void speakReplyWithFallback(res.spoken_reply, ttsEnabled)
              } else {
                pushDispatch('POSTURE ERR', res.error || res.spoken_reply)
                void speakReplyWithFallback(res.error || res.spoken_reply, ttsEnabled)
              }
            })
          } else if (intent.taskClass) {
            dispatchContextEvent({ type: 'step', kind: 'action', summary: `Model route hint -> ${intent.taskClass}` })
            pushDispatch('MODEL', `Optimized route: ${intent.taskClass}`)
            void speakReplyWithFallback(`Using ${intent.taskClass.replace('_', ' ')} route`, ttsEnabled)
          }
          return
        }
        case 'server_copilot': {
          if (intent.action === 'open_oobe') {
            setOnboardingOpen(false)
            setServerOobeOpen(true)
            pushDispatch('SERVER', 'Opened 4-step UprizeOS Server Setup OOBE')
            speakShortReply('Opening Server Setup OOBE', ttsEnabled)
            return
          }
          setServerLaunchCmd({
            nonce: Date.now(),
            tab: intent.tab,
            ...(intent.blueprintId ? { planBlueprintId: intent.blueprintId } : {}),
            ...(intent.itemId && intent.exposureMode
              ? { exposureChange: { itemId: intent.itemId, mode: intent.exposureMode } }
              : {}),
            ...(intent.action === 'open_join_code' ? { focusJoinCode: true } : {}),
            ...(intent.action === 'patch_status' ? { patchAction: 'status' } : {}),
            ...(intent.action === 'patch_verify' ? { patchAction: 'verify' } : {}),
            ...(intent.action === 'patch_rollback_preview'
              ? { patchAction: 'rollback_dry_run' }
              : {}),
          })
          openBasicWindow('server_manager')
          pushDispatch(
            'SERVER',
            intent.action === 'plan_blueprint' ||
              intent.action === 'plan_exposure' ||
              intent.action === 'patch_rollback_preview'
              ? `${intent.label} (dry-run preview — confirm to apply)`
              : intent.action === 'patch_verify'
                ? `${intent.label} (read-only cryptographic verification)`
                : `Opened ${intent.label}`,
          )
          speakShortReply(intent.label, ttsEnabled)
          return
        }
        case 'hydra_copilot': {
          if (intent.action === 'summon_agent' && intent.agentId) {
            void summonAgentUiDirectly(
              intent.agentId,
              `Summon interactive workspace for @${intent.agentId} (${q})`,
            )
            pushDispatch('A2A', intent.label)
            speakShortReply(intent.label, ttsEnabled)
            return
          }
          setA2aLaunchCmd({
            nonce: Date.now(),
            tab: intent.tab,
            ...(intent.pack && intent.tool ? { mcpPack: intent.pack, mcpTool: intent.tool } : {}),
            ...(intent.playbookId ? { playbookId: intent.playbookId, dryRunOnly: true } : {}),
          })
          openBasicWindow('a2a_studio')
          pushDispatch(
            'HYDRA',
            intent.action === 'run_playbook_preview'
              ? `${intent.label} (dry-run preview — confirm to apply)`
              : intent.label,
          )
          speakShortReply(intent.label, ttsEnabled)
          return
        }
        case 'generate_ui':
        default:
          void spawnOrUpdateDynamicUi(intent.prompt, {
            verb: intent.verbHint || activeVerb.id,
          })
      }
    },
    [
      activeVerb.id,
      closeTopWindow,
      cycleScene,
      dispatchContextEvent,
      firePulse,
      focusedAiWindow,
      focusedBasicWindow,
      minimizeTopWindow,
      openBasicWindow,
      openOnboarding,
      pushDispatch,
      selectVerb,
      selectWorkspace,
      showDesktop,
      spawnMcpUiWindow,
      spawnOrUpdateDynamicUi,
      summonAgentUiDirectly,
      toggleBrain,
      toggleCopilot,
      toggleExtensions,
      toggleRolodex,
      ttsEnabled,
      updateXrOptics,
    ],
  )

  const handleAddTask = useCallback(
    (e?: React.FormEvent) => {
      if (e) e.preventDefault()
      const title = taskInput.trim()
      if (!title) return
      const created: ActivityTask = {
        id: `task_${Date.now()}`,
        title,
        verb: activeVerb.id,
        done: false,
        createdAt: Date.now(),
      }
      setTasks((prev) => [created, ...prev])
      pushDispatch('TASK', `Pinned to ${activeVerb.label}: ${title}`)
      setTaskInput('')
      setShowTaskBar(false)
    },
    [activeVerb.id, activeVerb.label, pushDispatch, taskInput],
  )

  useEffect(() => {
    executeUtteranceRef.current = executeUtterance
  }, [executeUtterance])

  const triggerVoice = useCallback(() => {
    if (!voiceRef.current) voiceRef.current = new BrowserVoiceController()
    if (!aitherVoiceRef.current) aitherVoiceRef.current = new AitherVoiceFallbackController()
    const ctrl = voiceRef.current
    const fbCtrl = aitherVoiceRef.current
    if (voiceListening || ctrl.isActive() || fbCtrl.isActive()) {
      ctrl.stop()
      fbCtrl.stop()
      setVoiceListening(false)
      setVoiceTranscript('')
      return
    }
    if (!isBrowserVoiceSupported()) {
      void fbCtrl
        .start({
          onStart: () => {
            setVoiceListening(true)
            setVoiceTranscript('')
            firePulse()
          },
          onFinal: (t) => {
            setVoiceTranscript(t)
            setVoiceListening(false)
            executeUtterance(t, 'voice')
          },
          onEnd: () => setVoiceListening(false),
          onError: () => {
            setVoiceListening(false)
            setFieldOnly(false)
            promptRef.current?.focus()
            pushDispatch('VOICE', 'Mic STT unavailable — type command directly (or connect AitherVoice)')
          },
        })
      return
    }
    ctrl.start({
      onStart: () => {
        setVoiceListening(true)
        setVoiceTranscript('')
        firePulse()
      },
      onInterim: (t) => setVoiceTranscript(t),
      onFinal: (t) => {
        setVoiceTranscript(t)
        setVoiceListening(false)
        executeUtterance(t, 'voice')
      },
      onEnd: () => setVoiceListening(false),
      onError: (code) => {
        setVoiceListening(false)
        pushDispatch('VOICE', code === 'not-allowed' ? 'Mic permission denied — type command' : `Voice: ${code}`)
      },
    })
  }, [executeUtterance, firePulse, pushDispatch, voiceListening])

  useEffect(() => {
    return () => {
      voiceRef.current?.stop()
      aitherVoiceRef.current?.stop()
    }
  }, [])

  const handleDynamicWindowAction = useCallback(
    (win: DynamicAiWindow, msg: ActionMessage | ErrorMessage) => {
      if ('action' in msg) {
        if (win.htmlSource) {
          window.dispatchEvent(
            new CustomEvent('uprize-invoke-action', {
              detail: { windowId: win.id, action: msg.action.name },
            }),
          )
          return
        }
        const actName = msg.action.name
        const ctx = (msg.action.context || {}) as Record<string, unknown>

        // Bidirectional A2A / MCP-to-UI event handling on agent-owned DynamicAiWindows
        if (actName === 'a2a_handoff') {
          const toAgent = String(ctx.to_agent || win.handoffTargets?.[0] || 'hydra-ops-agent')
          void handleDynamicWindowHandoff(win, toAgent)
          return
        }

        if (win.a2aTaskId) {
          const runId = `ev_${Date.now().toString(36)}`
          setAiWindows((p) => p.map((w) => (w.id === win.id ? { ...w, loading: true, error: undefined } : w)))
          void sendA2aTaskEvent(win.a2aTaskId, {
            action_name: actName,
            source_component_id: msg.action.sourceComponentId,
            context: ctx,
          }).then((res) => {
            const data = res.offline
              ? buildClientA2aTaskEventPreview(win.a2aTaskId!, actName, ctx, win.agentId || 'hydra')
              : res.data
            if (res.status === 403 || data?.approval_required) {
              agUiBus.emit({
                type: 'APPROVAL_REQUIRED',
                runId,
                agentId: win.agentId,
                taskId: win.a2aTaskId,
                trustTier: 'T2',
                label: `T2 Approval Required: ${actName}`,
              })
              setAiWindows((p) =>
                p.map((w) =>
                  w.id === win.id
                    ? { ...w, loading: false, error: data?.detail || 'Fail-closed T2 gate: open A2A Studio to approve Decision Card.' }
                    : w,
                ),
              )
              return
            }
            const nextSrc =
              data?.a2uiSource ||
              (Array.isArray(data?.a2ui_messages) && data.a2ui_messages.length > 0
                ? data.a2ui_messages.map((m) => JSON.stringify(m)).join('\n')
                : undefined)
            setAiWindows((p) =>
              p.map((w) =>
                w.id === win.id
                  ? {
                      ...w,
                      loading: false,
                      a2uiSource: nextSrc || w.a2uiSource,
                      surfaceId: data?.surfaceId || w.surfaceId,
                      receiptId: data?.receipt_id || data?.audit_event_id || w.receiptId,
                      lastEvent: `${actName} ✓`,
                      history: w.a2uiSource
                        ? [
                            ...(w.history || []).slice(-6),
                            {
                              title: w.title,
                              subtitle: w.subtitle,
                              prompt: w.prompt,
                              engine: w.engine,
                              a2uiSource: w.a2uiSource,
                              actions: w.actions,
                            },
                          ]
                        : w.history,
                    }
                  : w,
              ),
            )
            agUiBus.emit({
              type: 'STATE_DELTA',
              runId,
              agentId: win.agentId,
              taskId: win.a2aTaskId,
              surfaceId: data?.surfaceId || win.surfaceId,
              label: `${win.agentId ? `@${win.agentId}` : 'A2A'} handled ${actName}`,
            })
            if (nextSrc) {
              agUiBus.emit({
                type: 'A2UI_SURFACE',
                runId,
                agentId: win.agentId,
                surfaceId: data?.surfaceId || win.surfaceId,
                label: `Updated ${win.title}`,
              })
            }
            if (data?.spawn_window) {
              spawnAgentDynamicWindow(data.spawn_window)
            }
            pushDispatch('A2A EVENT', `${actName} on ${win.title}`)
          })
          return
        }

        if (win.mcpBinding || actName === 'mcp_invoke' || actName === 'mcp_dry_run') {
          const pack = String(ctx.pack || win.mcpBinding?.pack || 'hydra-ops')
          const tool = String(ctx.tool || win.mcpBinding?.tool || 'brief.get')
          const cleanArgs: Record<string, unknown> = {}
          for (const [k, v] of Object.entries(ctx)) {
            if (k !== 'pack' && k !== 'tool' && k !== 'trust_tier') cleanArgs[k] = v
          }
          const runId = `mcpw_${Date.now().toString(36)}`
          // Enforce client fail-closed T2 gate before dispatching from a floating DynamicAiWindow
          const gate = evaluateMcpInvokeGate(pack, tool, cleanArgs, {
            dryRun: actName === 'mcp_dry_run',
            confirmT2: ctx.confirm_t2 === true,
            approvalCardId: typeof ctx.approval_card_id === 'string' ? ctx.approval_card_id : '',
          })
          if (!gate.allowed) {
            agUiBus.emit({
              type: 'APPROVAL_REQUIRED',
              runId,
              trustTier: 'T2',
              label: `T2 Gate: ${pack}.${tool}`,
              detail: gate.suggestedCardId,
            })
            setAiWindows((p) =>
              p.map((w) =>
                w.id === win.id
                  ? {
                      ...w,
                      loading: false,
                      error:
                        gate.reason ||
                        `Fail-closed T2 gate on ${pack}.${tool}: confirm Decision Card in MCP-to-UI Studio.`,
                    }
                  : w,
              ),
            )
            return
          }
          setAiWindows((p) => p.map((w) => (w.id === win.id ? { ...w, loading: true, error: undefined } : w)))
          void invokeMcpUiTool({
            pack,
            tool,
            org: gate.org,
            arguments: cleanArgs,
            dry_run: actName === 'mcp_dry_run',
            confirm_t2: ctx.confirm_t2 === true,
            approval_card_id: typeof ctx.approval_card_id === 'string' ? ctx.approval_card_id : undefined,
          }).then((res) => {
            const data = res.offline
              ? buildClientMcpUiInvokePreview({
                  pack,
                  tool,
                  arguments: cleanArgs,
                  dry_run: actName === 'mcp_dry_run',
                })
              : res.data
            if (res.status === 403 || data?.approval_required) {
              agUiBus.emit({
                type: 'APPROVAL_REQUIRED',
                runId,
                trustTier: 'T2',
                label: `T2 Gate: ${pack}.${tool}`,
              })
              setAiWindows((p) =>
                p.map((w) =>
                  w.id === win.id
                    ? { ...w, loading: false, error: data?.detail || `Fail-closed T2 gate on ${pack}.${tool}: confirm in MCP-to-UI Studio.` }
                    : w,
                ),
              )
              return
            }
            setAiWindows((p) =>
              p.map((w) =>
                w.id === win.id
                  ? {
                      ...w,
                      loading: false,
                      a2uiSource: data?.result_a2uiSource || w.a2uiSource,
                      surfaceId: data?.result_surface_id || w.surfaceId,
                      receiptId: data?.receipt_id || data?.audit_event_id || w.receiptId,
                      lastEvent: `${pack}.${tool} ✓`,
                    }
                  : w,
              ),
            )
            agUiBus.emit({
              type: 'STATE_DELTA',
              runId,
              surfaceId: data?.result_surface_id || win.surfaceId,
              trustTier: data?.trust_tier,
              label: `Invoked ${pack}.${tool}`,
            })
            if (data?.result_a2uiSource) {
              agUiBus.emit({
                type: 'A2UI_SURFACE',
                runId,
                surfaceId: data.result_surface_id,
                label: `Result ${pack}.${tool}`,
              })
            }
            pushDispatch('MCP-UI', `${pack}.${tool} · ${data?.receipt_id || 'ok'}`)
          })
          return
        }

        void spawnOrUpdateDynamicUi(win.prompt, {
          verb: win.verb,
          existingWindowId: win.id,
          surfaceId: win.surfaceId,
          action: {
            name: msg.action.name,
            sourceComponentId: msg.action.sourceComponentId,
            context: msg.action.context,
          },
        })
      } else if ('error' in msg) {
        void spawnOrUpdateDynamicUi(`${win.prompt} (fix UI issue: ${msg.error.message})`, {
          verb: win.verb,
          existingWindowId: win.id,
          surfaceId: win.surfaceId,
          previousHtml: win.htmlSource,
        })
      }
    },
    [handleDynamicWindowHandoff, pushDispatch, spawnAgentDynamicWindow, spawnOrUpdateDynamicUi],
  )

  const flipBarHorizontal = useCallback(
    (delta: -1 | 1) => {
      setBarLane((cur) => computeNextActionBarLane(cur, delta, hasActiveWindow))
      firePulse()
    },
    [firePulse, hasActiveWindow],
  )

  const flipBarVertical = useCallback(
    (delta: -1 | 1) => {
      if (barLane === 'ring') setRingSubIdx((i) => (i + delta + 3) % 3)
      else if (barLane === 'window') setWindowSubIdx((i) => (i + delta + 2) % 2)
      else if (barLane === 'agents') setAgentsSubIdx((i) => (i + delta + 2) % 2)
      else if (barLane === 'enterprise') setEnterpriseSubIdx((i) => (i + delta + 2) % 2)
      else if (barLane === 'xr') setXrSubIdx((i) => (i + delta + 1) % 1)
      else if (barLane === 'context') setContextSubIdx((i) => (i + delta + 2) % 2)
      else if (barLane === 'rolodex') {
        setRolodexSubIdx((i) => {
          const next = (i + delta + ROLODEX_BAR_SUBDECKS.length) % ROLODEX_BAR_SUBDECKS.length
          setRolodexDeck(ROLODEX_BAR_SUBDECKS[next].id)
          return next
        })
      } else if (barLane === 'copilot') setCopilotSubIdx((i) => (i + delta + 2) % 2)
      firePulse()
    },
    [barLane, firePulse],
  )

  useEffect(() => {
    flipBarHorizontalRef.current = flipBarHorizontal
    flipBarVerticalRef.current = flipBarVertical
  }, [flipBarHorizontal, flipBarVertical])

  const adaptiveBar = useMemo<{
    laneTitle: string
    subDeckLabel: string
    subDeckIndex: number
    subDeckCount: number
    slots: AdaptiveSlot[]
  }>(() => {
    const mk = (
      idx: number,
      id: string,
      icon: string,
      label: string,
      hint: string,
      accent: string,
      onRun: () => void,
      highlight?: boolean,
    ): AdaptiveSlot => ({
      key: `F${idx + 1}`,
      id,
      icon,
      label,
      hint,
      accent,
      highlight,
      onRun,
    })

    // Dedicated Hydra Desk · 10-Headed Business F1–F10 Shortcuts when `shellMode === 'hydra'`
    if (shellMode === 'hydra') {
      const runners: Record<string, () => void> = {
        hd_brief: () => {
          setA2aLaunchCmd({ nonce: Date.now(), tab: 'hydra', org: hydraOrg })
          openBasicWindow('a2a_studio')
        },
        hd_a2a: () => {
          setA2aLaunchCmd({ nonce: Date.now(), tab: 'a2a', org: hydraOrg })
          openBasicWindow('a2a_studio')
        },
        hd_hydra: () => {
          void summonAgentUiDirectly(
            'hydra',
            'Summon the 10-Headed Occupy Hydra live command deck and cross-app handoff board',
          )
        },
        hd_crm: () => openBasicWindow('salescompel'),
        hd_sign: () => {
          setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'signxline', org: hydraOrg })
          openBasicWindow('occupysaas')
        },
        hd_gidora: () => {
          setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'gidora', org: hydraOrg })
          openBasicWindow('occupysaas')
        },
        hd_greet: () => {
          setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'greetwell', org: hydraOrg })
          openBasicWindow('occupysaas')
        },
        hd_chat: () => {
          setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'whisperwell', org: hydraOrg })
          openBasicWindow('occupysaas')
        },
        hd_server: () => openBasicWindow('server_manager'),
        hd_voice: triggerVoice,
      }
      const slots: AdaptiveSlot[] = HYDRA_DESK_FKEY_SLOTS.map((spec, idx) =>
        mk(
          idx,
          spec.id,
          spec.icon,
          spec.id === 'hd_voice' && voiceListening ? 'Listening' : spec.label,
          spec.hint,
          spec.accent,
          runners[spec.id] || (() => openBasicWindow('occupysaas')),
          spec.id === 'hd_voice' ? voiceListening : spec.highlight,
        ),
      )
      return {
        laneTitle: 'HYDRA DESK · 10-HEADED BUSINESS',
        subDeckLabel: 'HYDRA F1–F10',
        subDeckIndex: 0,
        subDeckCount: 1,
        slots,
      }
    }

    if (barLane === 'window') {
      if (windowSubIdx === 1) {
        const slots: AdaptiveSlot[] = [
          ...UPRIZE_BASIC_APPS.slice(0, 6).map((app, i) =>
            mk(i, app.id, app.icon, app.label, app.hint, app.accent, () => {
              if (app.dynamicPrompt) void spawnOrUpdateDynamicUi(app.dynamicPrompt, { verb: 'create' })
              else openBasicWindow(app.basicWindowId, resolveBasicAppUrl(app))
            }),
          ),
          mk(6, 'wl_earth', '◎', 'Planet Earth', '3D Globe (Workspace 3)', '#F97316', () => setEarthExpanded(true)),
          mk(7, 'wl_ag', '✦', 'Agents Work', 'Live Activity (Workspace 2)', '#A78BFA', () => selectWorkspace(2)),
          mk(8, 'wl_rol', '▤', 'Rolodex', '3D Rolodex (Alt+R)', '#FACC15', () => toggleRolodex(true)),
          mk(9, 'wl_voice', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
        ]
        return { laneTitle: 'OS BASICS', subDeckLabel: 'APPS', subDeckIndex: 1, subDeckCount: 2, slots }
      }

      if (focusedAiWindow) {
        const slots: AdaptiveSlot[] = []
        for (const act of focusedAiWindow.actions.slice(0, 5)) {
          slots.push(
            mk(slots.length, `a2ui_${act.id}`, '✦', act.label, act.hint, focusedAiWindow.accent, () => {
              if (focusedAiWindow.htmlSource) {
                window.dispatchEvent(
                  new CustomEvent('uprize-invoke-action', {
                    detail: { windowId: focusedAiWindow.id, action: act.actionName },
                  }),
                )
                return
              }
              void spawnOrUpdateDynamicUi(focusedAiWindow.prompt, {
                verb: focusedAiWindow.verb,
                existingWindowId: focusedAiWindow.id,
                surfaceId: focusedAiWindow.surfaceId,
                action: { name: act.actionName, sourceComponentId: act.id },
              })
            }, slots.length === 0),
          )
        }
        while (slots.length < 5) {
          slots.push(
            mk(slots.length, `ai_gen_${slots.length}`, '+', 'New AI App', 'Generate another app (/)', ACCENT_HEX, () => {
              setStaged(true)
              setTimeout(() => promptRef.current?.focus(), 40)
            }),
          )
        }
        slots.push(
          mk(5, 'aw_max', '⤢', focusedAiWindow.maximized ? 'Restore' : 'Maximize', 'Toggle maximize', SECONDARY_HEX, () =>
            setAiWindows((p) => p.map((w) => (w.id === focusedAiWindow.id ? { ...w, maximized: !w.maximized } : w))),
          ),
          mk(6, 'aw_min', '—', 'Minimize', 'Minimize window', '#94A3B8', () => {
            const nextAi = aiWindows.map((w) => (w.id === focusedAiWindow.id ? { ...w, minimized: true } : w))
            setAiWindows(nextAi)
            syncRemainingTopWindowContext(basicWindows, nextAi)
          }),
          mk(7, 'aw_desk', '◫', staged ? 'Restore' : 'Desktop', 'Show Desktop (Alt+D)', '#38BDF8', showDesktop, staged),
          mk(8, 'aw_close', '✕', 'Close App', 'Close dynamic app (Alt+W)', '#F43F5E', closeTopWindow),
          mk(9, 'aw_voice', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice command (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
        )
        return {
          laneTitle: focusedAiWindow.title.slice(0, 11).toUpperCase(),
          subDeckLabel: 'AI APP',
          subDeckIndex: 0,
          subDeckCount: 2,
          slots: slots.slice(0, 10),
        }
      }

      if (mcpUiOpen && mcpHotbarActions.length > 0) {
        const mcpSlots: AdaptiveSlot[] = mcpHotbarActions.slice(0, 6).map((act, idx) =>
          mk(idx, `mcp_${idx}`, '▣', String(act.label || act.actionName || `Action ${idx + 1}`).slice(0, 14), `MCP-UI: ${act.actionName || act.label}`, '#38BDF8', () => {
            window.dispatchEvent(
              new CustomEvent('uprize-mcp-hotbar', {
                detail: { index: idx, actionName: act.actionName, label: act.label },
              }),
            )
            pushDispatch('MCP-UI', `Triggered ${act.label || act.actionName}`)
          }, idx === 0),
        )
        while (mcpSlots.length < 6) {
          mcpSlots.push(mk(mcpSlots.length, `mcp_pad_${mcpSlots.length}`, '✦', 'Generate App', 'Create dynamic AI app', ACCENT_HEX, () => { setStaged(true); setTimeout(() => promptRef.current?.focus(), 40) }))
        }
        mcpSlots.push(
          mk(6, 'mcp_close', '✕', 'Hide MCP-UI', 'Close MCP-UI card', '#F43F5E', () => setMcpUiOpen(false)),
          mk(7, 'mcp_ag', '✦', 'Agents Work', 'Workspace 2', '#A78BFA', () => selectWorkspace(2)),
          mk(8, 'mcp_ent', '▣', 'Enterprise', 'AitherIdentity & CRM', '#38BDF8', () => setBarLane('enterprise')),
          mk(9, 'mcp_v', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice command (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
        )
        return { laneTitle: 'MCP-UI', subDeckLabel: 'PROJECTED', subDeckIndex: 0, subDeckCount: 2, slots: mcpSlots }
      }

      const winTitle = focusedBasicWindow ? focusedBasicWindow.title : 'Desktop'
      const slots: AdaptiveSlot[] = [
        mk(0, 'wc_max', '⤢', focusedBasicWindow?.maximized ? 'Restore' : 'Maximize', `Toggle maximize ${winTitle}`, ACCENT_HEX, () => {
          if (focusedBasicWindow) {
            setBasicWindows((p) => p.map((w) => (w.id === focusedBasicWindow.id ? { ...w, maximized: !w.maximized } : w)))
          }
        }),
        mk(1, 'wc_min', '—', 'Minimize', `Minimize ${winTitle}`, '#94A3B8', () => {
          if (focusedBasicWindow) {
            const nextBasic = basicWindows.map((w) => (w.id === focusedBasicWindow.id ? { ...w, minimized: true } : w))
            setBasicWindows(nextBasic)
            syncRemainingTopWindowContext(nextBasic, aiWindows)
          }
        }),
        mk(2, 'wc_desk', '◫', staged ? 'Restore Wins' : 'Show Desktop', 'Show Desktop (Alt+D)', '#38BDF8', showDesktop, staged),
        mk(3, 'wc_gen', '✦', 'Generate App', 'Create dynamic AI app (/)', ACCENT_HEX, () => { setStaged(true); setTimeout(() => promptRef.current?.focus(), 40) }),
        mk(4, 'wc_earth', '◎', 'Planet Earth', 'Enlarge 3D Earth', '#F97316', () => setEarthExpanded(true)),
        mk(5, 'wc_ag', '✦', `${workSummary.activeCount} Working`, 'Agents Working', '#A78BFA', () => selectWorkspace(2)),
        mk(6, 'wc_rol', '▤', 'Rolodex', '3D Rolodex (Alt+R)', '#FACC15', () => toggleRolodex(true)),
        mk(7, 'wc_cop', '◈', 'Copilot', 'Copilot drawer (Alt+C)', '#38BDF8', () => toggleCopilot(), copilotOpen),
        mk(8, 'wc_close', '✕', 'Close Win', `Close ${winTitle} (Alt+W)`, '#F43F5E', closeTopWindow),
        mk(9, 'wc_voice', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice command (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
      ]
      return { laneTitle: winTitle.slice(0, 11).toUpperCase(), subDeckLabel: 'WINDOW', subDeckIndex: 0, subDeckCount: 2, slots }
    }

    if (barLane === 'agents') {
      const agList = workSummary.clusters.length > 0
        ? workSummary.clusters
        : ['orchestrator', 'planner', 'builder', 'researcher', 'monitor', 'verifier']
      const isActions = agentsSubIdx === 1
      const slots: AdaptiveSlot[] = isActions
        ? [
            mk(0, 'as_gen', '✦', 'New AI App', 'Generate dynamic AI app', ACCENT_HEX, () => { selectWorkspace(1); setTimeout(() => promptRef.current?.focus(), 40) }),
            mk(1, 'as_sb', '◎', 'Planet Earth', 'Enlarge 3D Globe', '#F97316', () => setEarthExpanded(true)),
            mk(2, 'as_sw', '✧', 'Swarm 1M', 'Workspace 1 — Swarm', ACCENT_HEX, () => selectWorkspace(1)),
            mk(3, 'as_br', '◎', 'Browser', 'Open Browser', '#38BDF8', () => openBasicWindow('browser')),
            mk(4, 'as_term', '>_', 'Terminal', 'Open Terminal', '#38BDF8', () => openBasicWindow('terminal')),
            mk(5, 'as_files', '▤', 'Files', 'Open Files', '#FACC15', () => openBasicWindow('files')),
            mk(6, 'as_set', '◈', 'Settings', 'System Settings', '#94A3B8', () => openBasicWindow('settings')),
            mk(7, 'as_cop', '◈', 'Copilot', 'Toggle Copilot (Alt+C)', '#38BDF8', () => toggleCopilot(), copilotOpen),
            mk(8, 'as_rol', '▤', 'Rolodex', '3D Rolodex (Alt+R)', '#FACC15', () => toggleRolodex(true)),
            mk(9, 'as_v', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
          ]
        : [
            mk(0, 'ag_all', '✦', `All (${workSummary.totalBeads})`, 'All working agents', ACCENT_HEX, () => { selectWorkspace(2); setAgentFilter(null) }, agentFilter === null),
            ...agList.slice(0, 6).map((ag, i) =>
              mk(
                i + 1,
                `ag_${ag}`,
                '●',
                `@${ag}`,
                `Filter work to @${ag}`,
                '#A78BFA',
                () => {
                  selectWorkspace(2)
                  setAgentFilter((cur) => (cur === ag ? null : ag))
                },
                agentFilter === ag,
              ),
            ),
            mk(7, 'ag_sw', '✧', 'Swarm 1M', 'Return to Swarm Desktop', ACCENT_HEX, () => selectWorkspace(1)),
            mk(8, 'ag_cop', '◈', 'Copilot', 'Toggle Copilot (Alt+C)', '#38BDF8', () => toggleCopilot(), copilotOpen),
            mk(9, 'ag_v', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
          ]
      return {
        laneTitle: agentFilter ? `@${agentFilter.toUpperCase()}` : 'AGENTS',
        subDeckLabel: isActions ? 'BASICS' : 'WORKING',
        subDeckIndex: agentsSubIdx,
        subDeckCount: 2,
        slots: slots.slice(0, 10),
      }
    }

    if (barLane === 'enterprise') {
      const isAudit = enterpriseSubIdx === 1
      const slots: AdaptiveSlot[] = isAudit
        ? [
            mk(0, 'ent_workos2', '▣', 'AitherIdentity', 'Enterprise Identity & SSO', '#38BDF8', () => openBasicWindow('workos'), true),
            mk(1, 'ent_zero2', '◆', 'ZeroAuthy', 'OIDC / SAML / MFA', '#38BDF8', () => openBasicWindow('zeroauthy')),
            mk(2, 'ent_proton2', '◆', 'Proton', 'Proton Sovereign Suite', '#8B5CF6', () => openBasicWindow('proton')),
            mk(3, 'ent_crm2', '◈', 'SalesCompel', 'Open-Source CRM', '#38BDF8', () => openBasicWindow('salescompel')),
            mk(4, 'ent_sw100k', '⚡', 'Swarm100K', 'Edge WASM Triage (WS2)', '#38BDF8', () => selectWorkspace(2)),
            mk(5, 'ent_quota', '◫', formatQuotaPillLabel(quotaSnap), 'AI Backends & Quota Telemetry', '#38BDF8', () => { setExtensionsTab('backends'); toggleExtensions(true) }),
            mk(6, 'ent_brain', '◆', 'Brain', 'Two-Tier Personal ↔ Company', '#A78BFA', () => toggleBrain(true)),
            mk(7, 'ent_set', '◈', 'OS Settings', 'Apply & Read-Back Controls', '#94A3B8', () => openBasicWindow('settings')),
            mk(8, 'ent_ctx', '◎', 'Context', 'Inspect Bounded Context', '#38BDF8', () => setBarLane('context')),
            mk(9, 'ent_v2', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
          ]
        : [
            mk(0, 'ent_server', '▣', 'Server Mgr', 'Roles, Solutions, Blueprints & GPO', '#38BDF8', () => openBasicWindow('server_manager'), true),
            mk(1, 'ent_workos', '▣', 'AitherIdentity', 'SSO, IAM, RBAC & Audit', '#38BDF8', () => openBasicWindow('workos')),
            mk(2, 'ent_crm', '◈', 'CRM', 'SalesCompel Pipeline', '#38BDF8', () => openBasicWindow('salescompel')),
            mk(3, 'ent_back', '⚡', 'Backends', 'Model Routing & Quotas', '#38BDF8', () => { setExtensionsTab('backends'); toggleExtensions(true) }),
            mk(4, 'ent_gen', '✦', 'Generate UI', 'Enterprise Command Board', ACCENT_HEX, () => void spawnOrUpdateDynamicUi('Build an interactive UprizeOS Enterprise Command Board with AitherIdentity posture, SalesCompel KPIs, and AI Quota status', { verb: 'finance' })),
            mk(5, 'ent_xr', '◎', 'XR Toggle', 'Toggle Spatial XR Deck', '#38BDF8', () => { if (!xrOptics.enabled) updateXrOptics({ enabled: true }); setXrHudOpen((v) => !v) }),
            mk(6, 'ent_zero', '◆', 'ZeroAuthy', 'OIDC / Passkeys / MFA', '#38BDF8', () => openBasicWindow('zeroauthy')),
            mk(7, 'ent_prot', '◆', 'Proton', 'Proton Sovereign Suite', '#8B5CF6', () => openBasicWindow('proton')),
            mk(8, 'ent_oobe', '▣', 'Server OOBE', '4-Step Server First-Boot Setup', '#38BDF8', () => setServerOobeOpen(true)),
            mk(9, 'ent_v', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
          ]
      return {
        laneTitle: 'ENTERPRISE',
        subDeckLabel: isAudit ? 'AUDIT' : 'IDENTITY',
        subDeckIndex: enterpriseSubIdx,
        subDeckCount: 2,
        slots,
      }
    }

    if (barLane === 'xr') {
      const slots: AdaptiveSlot[] = [
        mk(0, 'xr_deck', '◈', xrHudOpen ? 'Hide XR Deck' : 'XR Deck', 'Toggle Spatial XR HUD', '#38BDF8', () => { if (!xrOptics.enabled) updateXrOptics({ enabled: true }); setXrHudOpen((v) => !v) }, xrHudOpen),
        mk(1, 'xr_glass', '◎', xrGlassMode ? 'XR Glass ON' : 'XR Glass', 'Optical-See-Through Mode', '#38BDF8', toggleXrGlassMode, xrGlassMode),
        mk(2, 'xr_arc', '◫', '70° Arc', 'Arrange windows in spatial arc', '#38BDF8', () => spreadArcRef.current()),
        mk(3, 'xr_snap_l', '◧', 'Snap Left', 'Snap window left', '#38BDF8', () => executeXrRef.current('host.window.snap_left')),
        mk(4, 'xr_snap_r', '◨', 'Snap Right', 'Snap window right', '#38BDF8', () => executeXrRef.current('host.window.snap_right')),
        mk(5, 'xr_void', '◎', 'Void Focus', 'XR Void Focus backdrop', '#A78BFA', () => executeXrRef.current('xr.void_focus')),
        mk(6, 'xr_earth', '◎', '3D Earth', 'Planet Earth Globe (WS3)', '#F97316', () => selectWorkspace(3)),
        mk(7, 'xr_ag', '✦', 'BeadSpace', 'Agents Working (WS2)', '#A78BFA', () => selectWorkspace(2)),
        mk(8, 'xr_ctx', '◆', 'Context', 'Bounded Context Lane', '#38BDF8', () => setBarLane('context')),
        mk(9, 'xr_v', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
      ]
      return {
        laneTitle: 'SPATIAL XR',
        subDeckLabel: 'XR DECK',
        subDeckIndex: xrSubIdx,
        subDeckCount: 1,
        slots,
      }
    }

    if (barLane === 'context') {
      const isQuotaDeck = contextSubIdx === 1
      const slots: AdaptiveSlot[] = isQuotaDeck
        ? [
            mk(0, 'ctx_q1', '◫', formatQuotaPillLabel(quotaSnap), 'Open Backends & Quota Drawer', '#38BDF8', () => { setExtensionsTab('backends'); toggleExtensions(true) }, true),
            mk(1, 'ctx_q2', '⚡', 'Local Only', 'Set routing_mode = local_only', '#38BDF8', () => executeUtteranceRef.current('local only mode', 'keyboard')),
            mk(2, 'ctx_q3', '⇄', 'Local First', 'Set routing_mode = local_first', '#38BDF8', () => executeUtteranceRef.current('local first mode', 'keyboard')),
            mk(3, 'ctx_q4', '◈', 'Hybrid', 'Set routing_mode = hybrid_fusion', '#A78BFA', () => executeUtteranceRef.current('hybrid fusion mode', 'keyboard')),
            mk(4, 'ctx_q5', '⬡', `Swarm (${quotaSnap.swarms.microswarm_runs})`, 'Open Microswarm & Edge Workers', '#38BDF8', () => selectWorkspace(2)),
            mk(5, 'ctx_q6', '◆', contextEnvelope.privacy_tier.slice(0, 12), 'Privacy Tier', '#38BDF8', () => pushDispatch('PRIVACY', `${contextEnvelope.privacy_tier} · scrubbed=${String(contextEnvelope.scrubbed)}`)),
            mk(6, 'ctx_q7', '◈', 'Settings', 'Voice & OS Controls', '#94A3B8', () => openBasicWindow('settings')),
            mk(7, 'ctx_q8', '▣', 'Enterprise', 'Enterprise Lane', '#38BDF8', () => setBarLane('enterprise')),
            mk(8, 'ctx_q9', '✦', 'Generate', 'Generate UI with Context', ACCENT_HEX, () => { setStaged(true); setTimeout(() => promptRef.current?.focus(), 40) }),
            mk(9, 'ctx_qv', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
          ]
        : [
            mk(0, 'ctx_pin', '◆', contextEnvelope.pins.frozen ? 'Unpin Ctx' : 'Pin Context', 'Freeze/unfreeze active window in context', '#38BDF8', () => executeUtteranceRef.current(contextEnvelope.pins.frozen ? 'unpin context' : 'pin context', 'keyboard'), contextEnvelope.pins.frozen),
            mk(1, 'ctx_clr', '⌫', 'Reset Ctx', 'Clear recent context steps (<=6)', '#F59E0B', () => executeUtteranceRef.current('clear context', 'keyboard')),
            mk(2, 'ctx_win', '◫', contextEnvelope.active_window.sensitive ? '[REDACTED]' : contextEnvelope.active_window.title.slice(0, 14), 'Active scrubbed window', contextEnvelope.active_window.sensitive ? '#F59E0B' : '#38BDF8', () => pushDispatch('CONTEXT', contextEnvelope.context_summary)),
            mk(3, 'ctx_steps', '☰', `${contextEnvelope.recent_steps.length}/6 Steps`, 'Bounded ring buffer depth', '#38BDF8', () => pushDispatch('CONTEXT', `${contextEnvelope.recent_steps.length}/6 steps · hash ${contextEnvelope.content_hash}`)),
            mk(4, 'ctx_tok', '◈', `${contextEnvelope.token_budget.used_tokens}/${contextEnvelope.token_budget.max_tokens}t`, 'Bounded token budget', '#38BDF8', () => pushDispatch('BUDGET', `${contextEnvelope.token_budget.used_tokens} / ${contextEnvelope.token_budget.max_tokens} tokens`)),
            mk(5, 'ctx_drive', '◎', 'Drive w/ Ctx', 'Send context envelope to awdive', '#38BDF8', () => void dispatchDriveRef.current('toggle')),
            mk(6, 'ctx_gen', '✦', 'AI w/ Ctx', 'Generate UI using bounded context', ACCENT_HEX, () => void spawnOrUpdateDynamicUi(`Build workspace dashboard for ${contextEnvelope.active_window.app_id} (${contextEnvelope.active_verb})`, { verb: contextEnvelope.active_verb })),
            mk(7, 'ctx_ws2', '●', 'Swarm Ctx', 'Inspect Agent Swarm & Edge Workers', '#A78BFA', () => selectWorkspace(2)),
            mk(8, 'ctx_set', '◈', 'OS Ctrl', 'OS Configuration & Read-Back', '#94A3B8', () => openBasicWindow('settings')),
            mk(9, 'ctx_v', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
          ]
      return {
        laneTitle: contextEnvelope.pins.frozen ? 'CTX PINNED' : 'CONTEXT',
        subDeckLabel: isQuotaDeck ? 'QUOTA' : 'ENVELOPE',
        subDeckIndex: contextSubIdx,
        subDeckCount: 2,
        slots,
      }
    }

    if (barLane === 'rolodex') {
      const sub = ROLODEX_BAR_SUBDECKS[rolodexSubIdx] ?? ROLODEX_BAR_SUBDECKS[0]
      const pool = rolodexItems.filter((it) =>
        sub.id === 'favorites' ? it.favorite : it.deck === (sub.id as RolodexDeck),
      )
      const list = pool.length > 0 ? pool : rolodexItems
      const slots: AdaptiveSlot[] = []
      for (const it of list.slice(0, 7)) {
        slots.push(
          mk(slots.length, `rol_${it.id}`, it.favorite ? '★' : '◈', it.title, it.subtitle || it.deck, '#FACC15', () => launchRolodexItem(it)),
        )
      }
      while (slots.length < 7) {
        const extra = rolodexItems[slots.length % Math.max(1, rolodexItems.length)]
        if (!extra) break
        slots.push(mk(slots.length, `rolx_${extra.id}_${slots.length}`, '◈', extra.title, extra.deck, '#FACC15', () => launchRolodexItem(extra)))
      }
      slots.push(mk(slots.length, 'rol_fan', '▤', rolodexOpen ? 'Close Fan' : '3D Rolodex', '3D Rolodex (Alt+R)', '#FACC15', () => toggleRolodex(), rolodexOpen))
      slots.push(mk(slots.length, 'rol_cop', '✦', 'Copilot', 'Toggle Copilot (Alt+C)', '#38BDF8', () => toggleCopilot(), copilotOpen))
      slots.push(mk(slots.length, 'rol_voice', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening))
      return { laneTitle: 'ROLODEX', subDeckLabel: sub.label, subDeckIndex: rolodexSubIdx, subDeckCount: ROLODEX_BAR_SUBDECKS.length, slots: slots.slice(0, 10) }
    }

    if (barLane === 'copilot') {
      const isApps = copilotSubIdx === 1
      const slots: AdaptiveSlot[] = isApps
        ? [
            ...UPRIZE_BASIC_APPS.slice(0, 6).map((app, i) =>
              mk(i, `cp_${app.id}`, app.icon, app.label, app.hint, app.accent, () => {
                if (app.dynamicPrompt) void spawnOrUpdateDynamicUi(app.dynamicPrompt, { verb: 'create' })
                else openBasicWindow(app.basicWindowId, resolveBasicAppUrl(app))
              }),
            ),
            mk(6, 'cp_earth', '◎', 'Planet Earth', 'Enlarge 3D Globe', '#F97316', () => setEarthExpanded(true)),
            mk(7, 'cp_rol', '▤', 'Rolodex', '3D Rolodex (Alt+R)', '#FACC15', () => toggleRolodex(true)),
            mk(8, 'cp_ws4', '◫', `AI Apps (${aiWindows.length})`, 'Workspace 4 — AI Apps', ACCENT_HEX, () => selectWorkspace(4)),
            mk(9, 'cp_v', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
          ]
        : [
            mk(0, 'cp_tog', '✦', copilotOpen ? 'Hide Rail' : 'Open Copilot', 'Toggle Copilot drawer (Alt+C)', '#38BDF8', () => toggleCopilot(), copilotOpen),
            mk(1, 'cp_gen', '⚡', 'Generate App', 'Describe any app to build live (/)', ACCENT_HEX, () => { setWorkspace(1); setStaged(true); setFieldOnly(false); setTimeout(() => promptRef.current?.focus(), 40) }, true),
            mk(2, 'cp_mcp', '◈', 'MCP-to-UI', 'Mount an MCP App URL', '#38BDF8', () => { setWorkspace(1); setStaged(true); setFieldOnly(false); setPromptInput('mcp https://'); setTimeout(() => promptRef.current?.focus(), 40) }),
            mk(3, 'cp_ws4', '◫', `AI Apps (${aiWindows.length})`, 'Workspace 4 — Dynamic Apps', ACCENT_HEX, () => selectWorkspace(4)),
            mk(4, 'cp_ag', '✦', `${workSummary.activeCount} Working`, 'Agents Working', '#A78BFA', () => selectWorkspace(2)),
            mk(5, 'cp_earth', '◎', 'Planet Earth', 'Enlarge 3D Globe', '#F97316', () => setEarthExpanded(true)),
            mk(6, 'cp_sw', '✧', 'Swarm 1M', 'Workspace 1 — Swarm', ACCENT_HEX, () => selectWorkspace(1)),
            mk(7, 'cp_ro', '▤', 'Rolodex', '3D Rolodex (Alt+R)', '#FACC15', () => toggleRolodex(true)),
            mk(8, 'cp_task', '+', 'Pin Task', 'Pin a quick task (Alt+T)', '#38BDF8', openTaskComposer),
            mk(9, 'cp_v0', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
          ]
      return { laneTitle: 'COPILOT', subDeckLabel: isApps ? 'BASICS' : 'SESSION', subDeckIndex: copilotSubIdx, subDeckCount: 2, slots }
    }

    const mode: ActivityDeckMode = ACTIVITY_DECK_MODES[ringSubIdx] ?? 'suggestions'
    const slots: AdaptiveSlot[] = []
    if (mode === 'suggestions' && activeOsTier === 'fairies' && walked.depth === 0) {
      const a30Url = `https://a30.sh/?embed=1&from=fairies&workspace=${encodeURIComponent(hydraOrg)}`
      const fairiesSlots: AdaptiveSlot[] = [
        mk(0, 'fr_software', '⚡', 'Software Factory', 'awsh · $0 Fusion · awrise · Harbor', '#F5A642', () => openFairiesPlatformCommand('software'), true),
        mk(1, 'fr_research', '◈', 'Research Engine', 'Deep Research · Lyra · Math · JEPA', '#A78BFA', () => openFairiesPlatformCommand('research')),
        mk(2, 'fr_personas', '✦', '62 Personas', '11 Forge Divisions & 10 Flagship Apps', '#F5A642', () => openFairiesPlatformCommand('personas')),
        mk(3, 'fr_silicon', '⬡', 'Silicon Fabric', 'RTX 5090 · DGX Spark · MicroSec', '#38BDF8', () => openFairiesPlatformCommand('silicon')),
        mk(4, 'fr_swarms', '⬡', 'Swarms', 'Live BeadSpace & 62 Forge Agents', '#F5A642', () => selectWorkspace(2)),
        mk(5, 'fr_mcp', '▣', 'MCP-to-UI', '336 Modules · 2,568 Routed Tools', '#38BDF8', () => {
          setA2aLaunchCmd({ nonce: Date.now(), tab: 'mcp', org: hydraOrg })
          openBasicWindow('a2a_studio')
        }),
        mk(6, 'fr_earth', '◎', 'Planet Earth', 'Interactive 3D OSINT Globe', '#F97316', () => setEarthExpanded(true)),
        mk(7, 'fr_a30', '↗', 'a30.sh A2A', 'Live A2A Engine & Routed MCP Bridge', '#38BDF8', () => spawnMcpUiWindow(a30Url, 'A2A Engine · a30.sh')),
        mk(8, 'fr_connect', '⇄', '+ Connect', 'Antigravity · Claude · Codex · Cursor · Remote MCP · mcp.json · A2A/ACP', '#38BDF8', () => openConnectWorkspace('aither_stack')),
        mk(9, 'fr_voice', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice command (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
      ]
      return {
        laneTitle: 'FAIRIES · PLATFORM',
        subDeckLabel: 'COMMAND F1–F10',
        subDeckIndex: ringSubIdx,
        subDeckCount: 3,
        slots: fairiesSlots,
      }
    }
    if (mode === 'suggestions') {
      if (walked.depth > 0) {
        slots.push(mk(slots.length, 'pop', '⌫', 'Back Ring', 'Pop up one ring', '#F59E0B', popRing))
      }
      for (const n of walked.ringNodes.slice(0, 6)) {
        if (slots.length >= 6) break
        slots.push(mk(slots.length, n.id, n.icon, n.label, n.hint, n.source === 'world' ? '#F97316' : effectiveVerbAccent, () => triggerNode(n)))
      }
      for (const a of activeVerb.rolodexApps) {
        if (slots.length >= 7) break
        slots.push(mk(slots.length, a.id, a.icon, a.label, a.hint, '#FACC15', () => triggerNode(a)))
      }
      while (slots.length < 7) {
        const b = UPRIZE_BASIC_APPS[slots.length % UPRIZE_BASIC_APPS.length]
        slots.push(mk(slots.length, `pad_${b.id}_${slots.length}`, b.icon, b.label, b.hint, b.accent, () => {
          if (b.dynamicPrompt) void spawnOrUpdateDynamicUi(b.dynamicPrompt, { verb: 'create' })
          else openBasicWindow(b.basicWindowId, resolveBasicAppUrl(b))
        }))
      }
      slots.push(mk(slots.length, 'r_rol', '▤', 'Rolodex', '3D Rolodex (Alt+R)', '#FACC15', () => toggleRolodex(true)))
      slots.push(mk(slots.length, 'r_cop', '✦', 'Copilot', 'Toggle Copilot (Alt+C)', '#38BDF8', () => toggleCopilot()))
      slots.push(mk(slots.length, 'r_voice', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice command (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening))
    } else if (mode === 'tasks') {
      const openTasks = tasks.filter((t) => !t.done)
      const ordered = [
        ...openTasks.filter((t) => t.verb === activeVerb.id),
        ...openTasks.filter((t) => t.verb !== activeVerb.id),
      ]
      for (const t of ordered.slice(0, 6)) {
        slots.push(
          mk(slots.length, t.id, '☑', t.title, `Generate workspace for "${t.title}"`, '#38BDF8', () => {
            void spawnOrUpdateDynamicUi(t.title, { verb: t.verb })
          }),
        )
      }
      slots.push(mk(slots.length, 'add_task', '+', 'Pin Task', `Add task to ${activeVerb.label}`, '#38BDF8', openTaskComposer, true))
      while (slots.length < 8) {
        const item = rolodexItems[slots.length % Math.max(1, rolodexItems.length)]
        slots.push(item ? mk(slots.length, `tp_${item.id}_${slots.length}`, '◈', item.title, item.deck, '#FACC15', () => launchRolodexItem(item)) : mk(slots.length, `tp_r_${slots.length}`, '▤', 'Rolodex', '3D Rolodex', '#FACC15', () => toggleRolodex(true)))
      }
      slots.push(mk(slots.length, 't_cop', '✦', 'Copilot', 'Toggle Copilot', '#38BDF8', () => toggleCopilot()))
      slots.push(mk(slots.length, 't_v', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice command', ACCENT_HEX, triggerVoice, voiceListening))
    } else {
      for (const app of UPRIZE_BASIC_APPS.slice(0, 6)) {
        slots.push(
          mk(slots.length, `ra_${app.id}`, app.icon, app.label, app.hint, app.accent, () => {
            if (app.dynamicPrompt) void spawnOrUpdateDynamicUi(app.dynamicPrompt, { verb: 'create' })
            else openBasicWindow(app.basicWindowId, resolveBasicAppUrl(app))
          }),
        )
      }
      slots.push(
        mk(6, 'ra_earth', '◎', 'Planet Earth', 'Interactive 3D Globe', '#F97316', () => setEarthExpanded(true)),
        mk(7, 'ra_ag', '✦', 'Agents Work', 'Live Activity', '#A78BFA', () => selectWorkspace(2)),
        mk(8, 'ra_rol', '▤', 'Rolodex', '3D Rolodex (Alt+R)', '#FACC15', () => toggleRolodex(true), rolodexOpen),
        mk(9, 'ra_v', '◉', voiceListening ? 'Listening' : 'Voice', 'Voice (Alt+V)', ACCENT_HEX, triggerVoice, voiceListening),
      )
    }

    return { laneTitle: activeVerb.label.toUpperCase(), subDeckLabel: ACTIVITY_DECK_LABELS[mode], subDeckIndex: ringSubIdx, subDeckCount: 3, slots: slots.slice(0, 10) }
  }, [
    effectiveVerbAccent,
    activeVerb.id,
    activeVerb.label,
    activeVerb.rolodexApps,
    agentFilter,
    agentsSubIdx,
    aiWindows,
    barLane,
    basicWindows,
    closeTopWindow,
    contextEnvelope,
    contextSubIdx,
    copilotOpen,
    copilotSubIdx,
    enterpriseSubIdx,
    focusedAiWindow,
    focusedBasicWindow,
    launchRolodexItem,
    mcpHotbarActions,
    mcpUiOpen,
    openBasicWindow,
    openTaskComposer,
    popRing,
    pushDispatch,
    quotaSnap,
    ringSubIdx,
    rolodexItems,
    rolodexOpen,
    rolodexSubIdx,
    selectWorkspace,
    shellMode,
    showDesktop,
    spawnOrUpdateDynamicUi,
    staged,
    summonAgentUiDirectly,
    syncRemainingTopWindowContext,
    tasks,
    toggleBrain,
    toggleCopilot,
    toggleExtensions,
    toggleRolodex,
    toggleXrGlassMode,
    triggerNode,
    triggerVoice,
    updateXrOptics,
    voiceListening,
    walked.depth,
    walked.ringNodes,
    windowSubIdx,
    hydraOrg,
    workSummary.activeCount,
    workSummary.clusters,
    workSummary.totalBeads,
    activeOsTier,
    openConnectWorkspace,
    openFairiesPlatformCommand,
    spawnMcpUiWindow,
    xrGlassMode,
    xrHudOpen,
    xrOptics.enabled,
    xrSubIdx,
  ])

  useEffect(() => {
    slotRunnerRef.current = (idx: number) => {
      adaptiveBar.slots[idx]?.onRun()
    }
  }, [adaptiveBar.slots])

  const radialWedges = useMemo<readonly RadialPrimaryWedge[]>(
    () => [
      {
        id: 'generate',
        index: 1,
        label: 'Ask / Build',
        sub: 'Voice & AI Apps',
        icon: '✦',
        color: ACCENT_HEX,
        onDefault: () => { setWorkspace(1); setStaged(true); setFieldOnly(false); setTimeout(() => promptRef.current?.focus(), 40) },
        children: [
          { id: 'gen-voice', label: 'Talk Now', hint: 'Alt+V', icon: '◉', onRun: triggerVoice },
          { id: 'gen-app', label: 'Generate App', hint: 'A2UI v0.9', icon: '⚡', onRun: () => { setWorkspace(1); setStaged(true); setFieldOnly(false); setTimeout(() => promptRef.current?.focus(), 40) } },
          { id: 'gen-mcp', label: 'Mount MCP UI', hint: 'ui:// URL', icon: '◈', onRun: () => { setWorkspace(1); setStaged(true); setFieldOnly(false); setPromptInput('mcp https://'); setTimeout(() => promptRef.current?.focus(), 40) } },
          { id: 'gen-copilot', label: 'Copilot Rail', hint: 'Alt+C', icon: '✦', onRun: () => toggleCopilot(true) },
          { id: 'gen-agents', label: 'Agents Work', hint: 'Workspace 2', icon: '●', onRun: () => selectWorkspace(2) },
          { id: 'gen-earth', label: 'Planet Earth', hint: 'Workspace 3', icon: '◎', onRun: () => setEarthExpanded(true) },
        ],
      },
      {
        id: 'basics',
        index: 2,
        label: 'OS Basics',
        sub: 'Simple Apps',
        icon: '❖',
        color: '#38BDF8',
        onDefault: () => toggleRolodex(true),
        children: [
          { id: 'b-browser', label: 'Browser', hint: 'OS Window', icon: '◎', onRun: () => openBasicWindow('browser') },
          { id: 'b-terminal', label: 'Terminal', hint: 'OS Window', icon: '>_', onRun: () => openBasicWindow('terminal') },
          { id: 'b-files', label: 'Files', hint: 'OS Window', icon: '▤', onRun: () => openBasicWindow('files') },
          { id: 'b-notes', label: 'Notes', hint: 'Dynamic AI', icon: '✎', onRun: () => void spawnOrUpdateDynamicUi('Open a clean personal notes, checklist, and quick-capture workspace', { verb: 'create' }) },
          { id: 'b-artcraft', label: 'ArtCraft', hint: 'Fix Pictures', icon: '◈', onRun: () => openBasicWindow(undefined, resolveBasicAppUrl({ url: 'https://getartcraft.com/', nativeUrl: 'http://127.0.0.1:12345' })) },
          { id: 'b-rolodex', label: 'Rolodex', hint: 'Alt+R', icon: '★', onRun: () => toggleRolodex(true) },
        ],
      },
      {
        id: 'workspaces',
        index: 3,
        label: 'Workspaces',
        sub: '1 · 2 · 3 · 4',
        icon: '▤',
        color: '#4ADE80',
        onDefault: () => selectWorkspace(1),
        children: [
          { id: 'ws-1', label: '1 · Swarm', hint: 'Alt+1', icon: '✧', onRun: () => selectWorkspace(1) },
          { id: 'ws-2', label: '2 · Agents', hint: 'Alt+2', icon: '●', onRun: () => selectWorkspace(2) },
          { id: 'ws-3', label: '3 · Earth', hint: 'Alt+3', icon: '◎', onRun: () => selectWorkspace(3) },
          { id: 'ws-4', label: '4 · AI Apps', hint: 'Alt+4', icon: '✦', onRun: () => selectWorkspace(4) },
          { id: 'ws-desk', label: 'Show Desktop', hint: 'Alt+D', icon: '◫', onRun: showDesktop },
          { id: 'ws-task', label: 'Pin Task', hint: 'Alt+T', icon: '+', onRun: openTaskComposer },
        ],
      },
      {
        id: 'swarm',
        index: 4,
        label: 'Swarm',
        sub: '1M Particles',
        icon: '◆',
        color: '#EC4899',
        onDefault: cycleScene,
        children: [
          { id: 'sw-1m', label: '1M Density', hint: 'Alt+G', icon: '⚡', onRun: () => { selectWorkspace(1); setDensity(1048576); firePulse() } },
          { id: 'sw-sculpt', label: 'Sculpt Field', hint: 'Alt+S', icon: '◎', onRun: () => { selectWorkspace(1); setFieldOnly(true) } },
          { id: 'sw-morph', label: 'Morph Scene', hint: '64-Strand', icon: '❖', onRun: cycleScene },
          { id: 'sw-earth', label: 'Planet Earth', hint: '3D Globe', icon: '◎', onRun: () => setEarthExpanded(true) },
          { id: 'sw-agents', label: 'Agents Work', hint: `${workSummary.activeCount} Active`, icon: '✦', onRun: () => selectWorkspace(2) },
        ],
      },
      {
        id: 'mode',
        index: 5,
        label: 'Shell Mode',
        sub: 'Zen · Power',
        icon: '✓',
        color: '#FACC15',
        onDefault: () => setShellMode((m) => (m === 'zen' ? 'workspace' : 'zen')),
        children: [
          { id: 'm-hydra', label: 'Hydra Desk', hint: 'Pure Business', icon: '⬡', onRun: () => setShellMode('hydra') },
          { id: 'm-zen', label: 'Zen Mode', hint: 'Minimal UI', icon: '○', onRun: () => setShellMode('zen') },
          { id: 'm-work', label: 'Workspace', hint: 'Balanced', icon: '◫', onRun: () => setShellMode('workspace') },
          { id: 'm-power', label: 'Power Mode', hint: 'Full HUD', icon: '⚡', onRun: () => setShellMode('power') },
          { id: 'm-tts', label: ttsEnabled ? 'Mute Voice' : 'Spoken TTS', hint: 'Audio', icon: '◈', onRun: () => setTtsEnabled((v) => !v) },
          { id: 'm-chords', label: 'Chord HUD', hint: 'Hold Alt', icon: '⌘', onRun: () => setAltHeld((v) => !v) },
        ],
      },
      {
        id: 'settings',
        index: 6,
        label: 'Settings',
        sub: 'System Prefs',
        icon: '◈',
        color: '#F97316',
        onDefault: () => openBasicWindow('settings'),
        children: [
          { id: 'set-connect', label: '+ Connect', hint: 'Agents & MCP', icon: '⇄', onRun: () => openConnectWorkspace('aither_stack') },
          { id: 'set-srv', label: 'Server Mgr', hint: 'Roles & GPO', icon: '▣', onRun: () => openBasicWindow('server_manager') },
          { id: 'set-oobe', label: 'Server OOBE', hint: '4-Step Setup', icon: '✦', onRun: () => setServerOobeOpen(true) },
          { id: 'set-os', label: 'Preferences', hint: 'OS Window', icon: '◈', onRun: () => openBasicWindow('settings') },
          { id: 'set-tour', label: 'Orientation', hint: 'Alt+O', icon: '▲', onRun: () => openOnboarding('tour') },
          { id: 'set-occ', label: 'OccupySaaS', hint: 'ws_occupysaas', icon: '◎', onRun: () => openOnboarding('occupysaas') },
          { id: 'set-close', label: 'Close Window', hint: 'Alt+W', icon: '✕', onRun: closeTopWindow },
        ],
      },
    ],
    [
      closeTopWindow,
      cycleDensity,
      cycleScene,
      firePulse,
      openBasicWindow,
      openConnectWorkspace,
      openTaskComposer,
      selectWorkspace,
      showDesktop,
      spawnOrUpdateDynamicUi,
      toggleCopilot,
      toggleRolodex,
      triggerVoice,
      ttsEnabled,
      workSummary.activeCount,
    ],
  )

  useEffect(() => {
    let timer: number | null = null
    const onDown = (e: KeyboardEvent) => {
      if ((e.key === 'Alt' || e.key === 'Meta') && !e.repeat) {
        if (timer) window.clearTimeout(timer)
        timer = window.setTimeout(() => setAltHeld(true), 220)
      }
    }
    const clear = () => {
      if (timer) { window.clearTimeout(timer); timer = null }
      setAltHeld(false)
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', clear)
    window.addEventListener('blur', clear)
    return () => {
      if (timer) window.clearTimeout(timer)
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', clear)
      window.removeEventListener('blur', clear)
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
      const chord = (e.altKey || e.metaKey) && !e.ctrlKey

      // Capture Ctrl+K / Cmd+K strictly inside UprizeOS (never legacy command palette)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setFieldOnly(false)
        if (hasActiveWindow) setStaged(true)
        setTimeout(() => promptRef.current?.focus(), 30)
        return
      }

      if (windowSwitcherOpen) {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          setWindowSwitcherOpen(false)
          setWindowSwitcherKey(null)
          return
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          commitWindowSwitcherRef.current()
          return
        }
        if (e.key === 'Tab' || e.key === 'ArrowRight') {
          e.preventDefault()
          stepWindowSwitcherRef.current(e.shiftKey ? -1 : 1)
          return
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault()
          stepWindowSwitcherRef.current(-1)
          return
        }
      }

      if (chord) {
        const lower = e.key.toLowerCase()
        if (e.key === 'Tab' || e.code === 'Backquote') {
          e.preventDefault()
          stepWindowSwitcherRef.current(e.shiftKey ? -1 : 1)
          return
        }
        if (e.code === 'Space') {
          e.preventDefault()
          setRolodexOpen(false)
          setEarthExpanded(false)
          setRadialOpen((v) => !v)
          firePulse()
          return
        }
        if (e.key === '1') { e.preventDefault(); selectWorkspace(1); return }
        if (e.key === '2') { e.preventDefault(); selectWorkspace(2); return }
        if (e.key === '3') { e.preventDefault(); selectWorkspace(3); return }
        if (e.key === '4') { e.preventDefault(); selectWorkspace(4); return }
        if (lower === 'd') { e.preventDefault(); showDesktop(); return }
        if (lower === 'w') { e.preventDefault(); closeTopWindow(); return }
        if (lower === 'm' && hasActiveWindow) { e.preventDefault(); minimizeTopWindow(); return }
        if (lower === 'v') { e.preventDefault(); triggerVoice(); return }
        if (lower === 'r') { e.preventDefault(); toggleRolodex(); return }
        if (lower === 'c') { e.preventDefault(); toggleCopilot(); return }
        if (lower === 'x') { e.preventDefault(); toggleExtensions(); return }
        if (lower === 'b') { e.preventDefault(); toggleBrain(); return }
        if (lower === 'p') {
          e.preventDefault()
          setFieldOnly(false)
          if (hasActiveWindow) setStaged(true)
          setTimeout(() => promptRef.current?.focus(), 30)
          return
        }
        if (lower === 't') { e.preventDefault(); openTaskComposer(); return }
        if (lower === 'o') { e.preventDefault(); openOnboarding('tour'); return }
        if (lower === 'g') { e.preventDefault(); cycleDensity(); return }
        if (lower === 's') { e.preventDefault(); if (workspace === 1) setFieldOnly((v) => !v); return }
        if (lower === 'e') { e.preventDefault(); openBasicWindow('files'); return }
        if (e.key === '[') { e.preventDefault(); flipBarHorizontal(-1); return }
        if (e.key === ']') { e.preventDefault(); flipBarHorizontal(1); return }
        if (e.key === 'ArrowLeft' && hasActiveWindow) {
          e.preventDefault()
          snapFocusedWindowRef.current('left')
          return
        }
        if (e.key === 'ArrowRight' && hasActiveWindow) {
          e.preventDefault()
          snapFocusedWindowRef.current('right')
          return
        }
        if (e.shiftKey && e.key === 'ArrowUp' && hasActiveWindow) {
          e.preventDefault()
          snapFocusedWindowRef.current('maximize')
          return
        }
        if (e.shiftKey && e.key === 'ArrowDown' && hasActiveWindow) {
          e.preventDefault()
          snapFocusedWindowRef.current('center')
          return
        }
        if (e.key === 'ArrowUp') { e.preventDefault(); flipBarVertical(-1); return }
        if (e.key === 'ArrowDown') { e.preventDefault(); flipBarVertical(1); return }
      }

      if (/^F([1-9]|10)$/.test(e.key) && !rolodexOpen && !radialOpen) {
        e.preventDefault()
        adaptiveBar.slots[Number(e.key.slice(1)) - 1]?.onRun()
        return
      }

      if (rolodexOpen || radialOpen || earthExpanded) return

      if (e.key === 'Escape') {
        if (themePickerOpen) return setThemePickerOpen(false)
        if (adaptivePopoverOpen) return setAdaptivePopoverOpen(false)
        if (hydraRailOpen) return setHydraRailOpen(false)
        if (xrHudOpen) return setXrHudOpen(false)
        if (showTaskBar) return setShowTaskBar(false)
        if (mcpUiOpen) return setMcpUiOpen(false)
        if (brainOpen) return toggleBrain(false)
        if (extensionsOpen) return toggleExtensions(false)
        if (copilotOpen) return toggleCopilot(false)
        if (inInput) return (e.target as HTMLElement).blur()
        if (fieldOnly) return setFieldOnly(false)
        if (path.length > 0) return popRing()
        return
      }

      if (inInput || hasActiveWindow) return

      if (e.key === 'q' || e.key === 'Q') { e.preventDefault(); setRadialOpen((v) => !v); firePulse(); return }
      if (e.key === '/') { e.preventDefault(); setFieldOnly(false); promptRef.current?.focus(); return }
      if (e.key === 'r' || e.key === 'R') { e.preventDefault(); toggleRolodex(); return }
      if (e.key === 'c' || e.key === 'C') { e.preventDefault(); toggleCopilot(); return }
      if (e.key === 'f' || e.key === 'F') { e.preventDefault(); if (workspace === 1) setFieldOnly((v) => !v); return }
      if (e.key === '[') { e.preventDefault(); flipBarHorizontal(-1); return }
      if (e.key === ']') { e.preventDefault(); flipBarHorizontal(1); return }
      if (e.key === 'PageDown') { e.preventDefault(); flipBarVertical(1); return }
      if (e.key === 'PageUp') { e.preventDefault(); flipBarVertical(-1); return }
      if (e.key === 'Backspace' && path.length > 0) { e.preventDefault(); popRing(); return }
      if (e.key === 'v' || e.key === 'V') { e.preventDefault(); triggerVoice(); return }

      const verbByKey = verbs.find((v) => v.keyHint === e.key)
      if (verbByKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        selectVerb(verbByKey.id)
        return
      }
      if (workspace === 1 && !fieldOnly) {
        if (e.key === 'ArrowRight') { e.preventDefault(); setFocusIdx((i) => (i + 1) % Math.max(1, orbitNodes.length)) }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); setFocusIdx((i) => (i - 1 + Math.max(1, orbitNodes.length)) % Math.max(1, orbitNodes.length)) }
        else if (e.key === 'ArrowDown') { e.preventDefault(); const cur = verbs.findIndex((v) => v.id === activeVerb.id); selectVerb(verbs[(cur + 1) % verbs.length].id) }
        else if (e.key === 'ArrowUp') { e.preventDefault(); const cur = verbs.findIndex((v) => v.id === activeVerb.id); selectVerb(verbs[(cur - 1 + verbs.length) % verbs.length].id) }
        else if (e.key === 'Enter' && orbitNodes[focusIdx]) { e.preventDefault(); triggerNode(orbitNodes[focusIdx]) }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    activeVerb.id,
    adaptiveBar.slots,
    adaptivePopoverOpen,
    brainOpen,
    closeTopWindow,
    copilotOpen,
    cycleDensity,
    earthExpanded,
    extensionsOpen,
    fieldOnly,
    firePulse,
    flipBarHorizontal,
    flipBarVertical,
    focusIdx,
    hasActiveWindow,
    hydraRailOpen,
    mcpUiOpen,
    minimizeTopWindow,
    openBasicWindow,
    openTaskComposer,
    orbitNodes,
    path.length,
    popRing,
    radialOpen,
    rolodexOpen,
    selectVerb,
    selectWorkspace,
    showDesktop,
    showTaskBar,
    themePickerOpen,
    toggleBrain,
    toggleCopilot,
    toggleExtensions,
    toggleRolodex,
    triggerNode,
    triggerVoice,
    verbs,
    windowSwitcherOpen,
    workspace,
    xrHudOpen,
  ])

  const activeSceneMeta = PARTICLE_SCENES[sceneId] ?? PARTICLE_SCENES[0]
  const densityLabel = DENSITY_STEPS.find((d) => d.value === density)?.label ?? '524K'
  const activeTaskCount = useMemo(() => tasks.filter((t) => !t.done).length, [tasks])

  const focusWindowById = useCallback(
    (id: string, kind: 'os' | 'ai') => {
      if (kind === 'ai') {
        const w = aiWindows.find((win) => win.id === id)
        if (!w) return
        if (staged || w.minimized) {
          setStaged(false)
          const z = ++nextZRef.current
          setAiWindows((p) =>
            p.map((item) =>
              item.id === id ? { ...clampExistingWindowRect(item, isEmbedded, windowRectOpts), minimized: false, z } : item,
            ),
          )
          setActiveWinRef({ kind: 'ai', id })
          dispatchContextEvent({
            type: 'window_focus',
            window: {
              id: w.id,
              title: w.title,
              app_id: w.verb,
              backend: w.htmlSource ? 'html' : w.engine === 'mcp-ui' ? 'mcp-ui' : 'a2ui',
            },
          })
        } else if (focusedAiWindow?.id === id) {
          const nextAi = aiWindows.map((item) => (item.id === id ? { ...item, minimized: true } : item))
          setAiWindows(nextAi)
          syncRemainingTopWindowContext(basicWindows, nextAi)
        } else {
          const z = ++nextZRef.current
          setAiWindows((p) => p.map((item) => (item.id === id ? { ...item, z } : item)))
          setActiveWinRef({ kind: 'ai', id })
          dispatchContextEvent({
            type: 'window_focus',
            window: {
              id: w.id,
              title: w.title,
              app_id: w.verb,
              backend: w.htmlSource ? 'html' : w.engine === 'mcp-ui' ? 'mcp-ui' : 'a2ui',
            },
          })
        }
        return
      }
      if (id.startsWith('hydra:')) {
        const key = id.slice('hydra:'.length)
        const hw = childHydraWindows.find((win) => win.key === key)
        if (!hw) return
        if (staged || hw.minimized) {
          setStaged(false)
          const z = ++nextZRef.current
          setChildHydraWindows((p) =>
            p.map((item) =>
              item.key === key ? { ...clampExistingWindowRect(item, isEmbedded, windowRectOpts), minimized: false, z } : item,
            ),
          )
          setActiveWinRef({ kind: 'hydra', id: key })
        } else if (focusedChildHydraWindow?.key === key) {
          setChildHydraWindows((p) => p.map((item) => (item.key === key ? { ...item, minimized: true } : item)))
        } else {
          const z = ++nextZRef.current
          setChildHydraWindows((p) => p.map((item) => (item.key === key ? { ...item, z } : item)))
          setActiveWinRef({ kind: 'hydra', id: key })
        }
        return
      }
      const w = basicWindows.find((win) => win.id === id && (win.ownerTier ?? 'uprizeos') === activeOsTier)
      if (!w) return
      if (staged || w.minimized) {
        setStaged(false)
        const z = ++nextZRef.current
        setBasicWindows((p) =>
          p.map((item) =>
            item.id === id && (item.ownerTier ?? 'uprizeos') === activeOsTier ? { ...clampExistingWindowRect(item, isEmbedded, windowRectOpts), minimized: false, z } : item,
          ),
        )
        setActiveWinRef({ kind: 'os', id })
        dispatchContextEvent({
          type: 'window_focus',
          window: { id: w.id, title: BASIC_TITLES[w.id], app_id: w.id, backend: 'basic' },
        })
      } else if (focusedBasicWindow?.id === id) {
        const nextBasic = basicWindows.map((item) => (item.id === id && (item.ownerTier ?? 'uprizeos') === activeOsTier ? { ...item, minimized: true } : item))
        setBasicWindows(nextBasic)
        syncRemainingTopWindowContext(nextBasic, aiWindows)
      } else {
        const z = ++nextZRef.current
        setBasicWindows((p) => p.map((item) => (item.id === id && (item.ownerTier ?? 'uprizeos') === activeOsTier ? { ...item, z } : item)))
        setActiveWinRef({ kind: 'os', id })
        dispatchContextEvent({
          type: 'window_focus',
          window: { id: w.id, title: BASIC_TITLES[w.id], app_id: w.id, backend: 'basic' },
        })
      }
    },
    [
      activeOsTier,
      aiWindows,
      basicWindows,
      childHydraWindows,
      dispatchContextEvent,
      focusedAiWindow?.id,
      focusedBasicWindow?.id,
      focusedChildHydraWindow?.key,
      isEmbedded,
      staged,
      syncRemainingTopWindowContext,
      windowRectOpts,
    ],
  )

  const closeWindowById = useCallback(
    (id: string, kind: 'os' | 'ai') => {
      if (kind === 'ai') {
        const nextAi = aiWindows.filter((w) => w.id !== id)
        setAiWindows(nextAi)
        syncRemainingTopWindowContext(basicWindows, nextAi, childHydraWindows)
      } else if (id.startsWith('hydra:')) {
        const key = id.slice('hydra:'.length)
        const nextHydra = childHydraWindows.filter((w) => w.key !== key)
        setChildHydraWindows(nextHydra)
        syncRemainingTopWindowContext(basicWindows, aiWindows, nextHydra)
      } else {
        const nextBasic = basicWindows.filter((w) => !(w.id === id && (w.ownerTier ?? 'uprizeos') === activeOsTier))
        setBasicWindows(nextBasic)
        syncRemainingTopWindowContext(nextBasic, aiWindows, childHydraWindows)
      }
      firePulse()
    },
    [activeOsTier, aiWindows, basicWindows, childHydraWindows, firePulse, syncRemainingTopWindowContext],
  )

  // Deterministic MRU list of all open/minimized windows in the current OS tier for Alt+Tab switcher
  const switchableWindows = useMemo<SwitchableWindowItem[]>(() => {
    const items: SwitchableWindowItem[] = [
      ...tierBasicWindows.map((w) => ({
        id: w.id,
        kind: 'os' as const,
        title: w.customTitle && !w.showNative ? w.customTitle : w.title,
        z: w.z,
        minimized: w.minimized,
      })),
      ...tierAiWindows.map((w) => ({
        id: w.id,
        kind: 'ai' as const,
        title: w.title,
        z: w.z,
        minimized: w.minimized,
      })),
      ...tierChildHydraWindows.map((w) => ({
        id: w.key,
        kind: 'hydra' as const,
        title: w.title,
        z: w.z,
        minimized: w.minimized,
      })),
    ]
    return orderWindowsForSwitcher(items)
  }, [tierAiWindows, tierBasicWindows, tierChildHydraWindows])

  const applyWindowSnapZone = useCallback(
    (target: { kind: 'os' | 'ai' | 'hydra'; id: string }, zone: WindowSnapZone) => {
      const snapped = computeSnapZoneRect(zone, isEmbedded, windowRectOpts)
      const z = ++nextZRef.current
      setStaged(false)
      if (target.kind === 'ai') {
        setAiWindows((prev) =>
          prev.map((w) =>
            w.id === target.id
              ? { ...w, minimized: false, maximized: snapped.maximized, x: snapped.x, y: snapped.y, w: snapped.w, h: snapped.h, z }
              : w,
          ),
        )
        setActiveWinRef({ kind: 'ai', id: target.id })
      } else if (target.kind === 'hydra') {
        setChildHydraWindows((prev) =>
          prev.map((w) =>
            w.key === target.id
              ? { ...w, minimized: false, maximized: snapped.maximized, x: snapped.x, y: snapped.y, w: snapped.w, h: snapped.h, z }
              : w,
          ),
        )
        setActiveWinRef({ kind: 'hydra', id: target.id })
      } else {
        setBasicWindows((prev) =>
          prev.map((w) =>
            w.id === target.id && (w.ownerTier ?? 'uprizeos') === activeOsTier
              ? { ...w, minimized: false, maximized: snapped.maximized, x: snapped.x, y: snapped.y, w: snapped.w, h: snapped.h, z }
              : w,
          ),
        )
        setActiveWinRef({ kind: 'os', id: target.id })
      }
      pushDispatch('WINDOW', WINDOW_SNAP_ZONE_LABELS[zone])
      firePulse()
    },
    [activeOsTier, firePulse, isEmbedded, pushDispatch, windowRectOpts],
  )

  const snapFocusedWindow = useCallback(
    (zone: WindowSnapZone) => {
      if (focusedAiWindow) {
        applyWindowSnapZone({ kind: 'ai', id: focusedAiWindow.id }, zone)
      } else if (focusedChildHydraWindow) {
        applyWindowSnapZone({ kind: 'hydra', id: focusedChildHydraWindow.key }, zone)
      } else if (focusedBasicWindow) {
        applyWindowSnapZone({ kind: 'os', id: focusedBasicWindow.id }, zone)
      }
    },
    [applyWindowSnapZone, focusedAiWindow, focusedBasicWindow, focusedChildHydraWindow],
  )

  const activateSwitcherKey = useCallback(
    (key: string) => {
      const idx = key.indexOf(':')
      if (idx < 0) return
      const kind = key.slice(0, idx)
      const id = key.slice(idx + 1)
      if (kind === 'ai') {
        const w = aiWindows.find((win) => win.id === id)
        if (!w) return
        setStaged(false)
        const z = ++nextZRef.current
        setAiWindows((p) =>
          p.map((item) =>
            item.id === id ? { ...clampExistingWindowRect(item, isEmbedded, windowRectOpts), minimized: false, z } : item,
          ),
        )
        setActiveWinRef({ kind: 'ai', id })
      } else if (kind === 'hydra') {
        const hw = childHydraWindows.find((win) => win.key === id)
        if (!hw) return
        setStaged(false)
        const z = ++nextZRef.current
        setChildHydraWindows((p) =>
          p.map((item) =>
            item.key === id ? { ...clampExistingWindowRect(item, isEmbedded, windowRectOpts), minimized: false, z } : item,
          ),
        )
        setActiveWinRef({ kind: 'hydra', id })
      } else {
        const w = basicWindows.find((win) => win.id === id && (win.ownerTier ?? 'uprizeos') === activeOsTier)
        if (!w) return
        setStaged(false)
        const z = ++nextZRef.current
        setBasicWindows((p) =>
          p.map((item) =>
            item.id === id && (item.ownerTier ?? 'uprizeos') === activeOsTier
              ? { ...clampExistingWindowRect(item, isEmbedded, windowRectOpts), minimized: false, z }
              : item,
          ),
        )
        setActiveWinRef({ kind: 'os', id })
      }
      firePulse()
    },
    [activeOsTier, aiWindows, basicWindows, childHydraWindows, firePulse, isEmbedded, windowRectOpts],
  )

  const stepWindowSwitcher = useCallback(
    (direction: 1 | -1) => {
      if (switchableWindows.length === 0) return
      if (switchableWindows.length === 1) {
        const only = switchableWindows[0]
        activateSwitcherKey(`${only.kind}:${only.id}`)
        return
      }
      const currentKey =
        windowSwitcherOpen && windowSwitcherKey
          ? windowSwitcherKey
          : activeWinRef
            ? `${activeWinRef.kind}:${activeWinRef.id}`
            : null
      const next = cycleWindowFocusOrder(switchableWindows, currentKey, direction)
      if (!next) return
      setWindowSwitcherOpen(true)
      setWindowSwitcherKey(`${next.kind}:${next.id}`)
    },
    [activateSwitcherKey, activeWinRef, switchableWindows, windowSwitcherKey, windowSwitcherOpen],
  )

  const commitWindowSwitcher = useCallback(
    (explicitKey?: string | null) => {
      const targetKey = explicitKey ?? windowSwitcherKey
      setWindowSwitcherOpen(false)
      setWindowSwitcherKey(null)
      if (targetKey) {
        activateSwitcherKey(targetKey)
      }
    },
    [activateSwitcherKey, windowSwitcherKey],
  )

  useEffect(() => {
    snapFocusedWindowRef.current = snapFocusedWindow
    stepWindowSwitcherRef.current = stepWindowSwitcher
    commitWindowSwitcherRef.current = commitWindowSwitcher
  }, [commitWindowSwitcher, snapFocusedWindow, stepWindowSwitcher])

  // Auto-commit Alt+Tab selection when user releases Alt/Meta modifier
  useEffect(() => {
    if (!windowSwitcherOpen) return
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt' || e.key === 'Meta') {
        commitWindowSwitcherRef.current()
      }
    }
    window.addEventListener('keyup', onKeyUp)
    return () => window.removeEventListener('keyup', onKeyUp)
  }, [windowSwitcherOpen])

  const applyFocusedWindowTransform = useCallback(
    (
      target: { kind: 'os' | 'ai' | 'hydra'; id: string },
      mode: 'maximize' | 'unmaximize' | 'pinch_scale',
      scale?: number,
    ) => {
      const z = ++nextZRef.current
      const transform = <T extends { x: number; y: number; w: number; h: number; maximized: boolean }>(w: T): T => {
        if (mode === 'maximize') {
          return { ...w, minimized: false, maximized: true, z }
        }
        if (mode === 'unmaximize') {
          const restored = computeRestoredFloatingRect(w, isEmbedded, windowRectOpts)
          return { ...w, ...restored, minimized: false, maximized: false, z }
        }
        const scaled = scaleWindowRectByFactor(w, scale ?? 1, isEmbedded, windowRectOpts)
        return {
          ...w,
          x: scaled.x,
          y: scaled.y,
          w: scaled.w,
          h: scaled.h,
          minimized: false,
          maximized: scaled.maximized,
          z,
        }
      }

      setStaged(false)
      if (target.kind === 'ai') {
        setAiWindows((prev) => prev.map((w) => (w.id === target.id ? transform(w) : w)))
        setActiveWinRef({ kind: 'ai', id: target.id })
      } else if (target.kind === 'hydra') {
        setChildHydraWindows((prev) => prev.map((w) => (w.key === target.id ? transform(w) : w)))
        setActiveWinRef({ kind: 'hydra', id: target.id })
      } else {
        setBasicWindows((prev) =>
          prev.map((w) =>
            w.id === target.id && (w.ownerTier ?? 'uprizeos') === activeOsTier ? transform(w) : w,
          ),
        )
        setActiveWinRef({ kind: 'os', id: target.id })
      }
      firePulse()
    },
    [activeOsTier, firePulse, isEmbedded, windowRectOpts],
  )

  const handleNativeGesture = useCallback(
    (detail: UprizeGestureDetail) => {
      const focusedWindow = focusedAiWindow
        ? {
            kind: 'ai' as const,
            id: focusedAiWindow.id,
            title: focusedAiWindow.title,
            maximized: focusedAiWindow.maximized,
          }
        : focusedChildHydraWindow
          ? {
              kind: 'hydra' as const,
              id: focusedChildHydraWindow.key,
              title: focusedChildHydraWindow.title,
              maximized: focusedChildHydraWindow.maximized,
            }
          : focusedBasicWindow
            ? {
                kind: 'os' as const,
                id: focusedBasicWindow.id,
                title:
                  focusedBasicWindow.customTitle && !focusedBasicWindow.showNative
                    ? focusedBasicWindow.customTitle
                    : focusedBasicWindow.title,
                maximized: focusedBasicWindow.maximized,
              }
            : null

      const topShellOverlay = pickTopShellOverlay({
        window_switcher: windowSwitcherOpen,
        server_oobe: serverOobeOpen,
        onboarding: onboardingOpen,
        radial: radialOpen,
        rolodex: rolodexOpen,
        earth: earthExpanded,
        extensions: extensionsOpen,
        brain: brainOpen,
        copilot: copilotOpen,
        hydra_rail: hydraRailOpen,
        xr_hud: xrHudOpen,
        task_bar: showTaskBar,
        mcp_ui: mcpUiOpen,
        theme_picker: themePickerOpen,
        adaptive_popover: adaptivePopoverOpen,
      })

      const minimizedWindows = switchableWindows.filter((w) => w.minimized)
      const currentSwitcherKey = focusedWindow
        ? `${focusedWindow.kind}:${focusedWindow.id}`
        : activeWinRef
          ? `${activeWinRef.kind}:${activeWinRef.id}`
          : null

      const planInput = {
        detail,
        hasRegisteredChildOverlay: getRegisteredGestureDismissCount() > 0,
        topShellOverlay,
        staged,
        focusedWindow,
        minimizedWindows,
        switchableWindows,
        currentSwitcherKey,
        workspace,
        fieldOnly,
      }

      let decision: GesturePlanDecision = resolveGestureWindowPlan(planInput)

      if (decision.kind === 'dismiss_child_overlay') {
        if (tryDismissTopGestureOverlay()) {
          pushDispatch('GESTURE', 'Dismissed overlay')
          firePulse()
          return
        }
        decision = resolveGestureWindowPlan({ ...planInput, hasRegisteredChildOverlay: false })
      }

      switch (decision.kind) {
        case 'dismiss_shell_overlay': {
          switch (decision.overlay) {
            case 'window_switcher':
              setWindowSwitcherOpen(false)
              setWindowSwitcherKey(null)
              break
            case 'server_oobe':
              setServerOobeOpen(false)
              break
            case 'onboarding':
              setOnboardingOpen(false)
              break
            case 'radial':
              setRadialOpen(false)
              break
            case 'rolodex':
              toggleRolodex(false)
              break
            case 'earth':
              setEarthExpanded(false)
              break
            case 'extensions':
              toggleExtensions(false)
              break
            case 'brain':
              toggleBrain(false)
              break
            case 'copilot':
              toggleCopilot(false)
              break
            case 'hydra_rail':
              setHydraRailOpen(false)
              break
            case 'xr_hud':
              setXrHudOpen(false)
              break
            case 'task_bar':
              setShowTaskBar(false)
              break
            case 'mcp_ui':
              setMcpUiOpen(false)
              break
            case 'theme_picker':
              setThemePickerOpen(false)
              break
            case 'adaptive_popover':
              setAdaptivePopoverOpen(false)
              break
          }
          pushDispatch('GESTURE', `Closed ${decision.overlay.replace(/_/g, ' ')}`)
          firePulse()
          return
        }
        case 'unmaximize_window':
          applyFocusedWindowTransform(decision.target, 'unmaximize')
          pushDispatch('GESTURE', `Restored ${decision.title}`)
          return
        case 'maximize_window':
          applyFocusedWindowTransform(decision.target, 'maximize')
          pushDispatch('GESTURE', `Maximized ${decision.title}`)
          return
        case 'minimize_window':
          minimizeTopWindow()
          pushDispatch('GESTURE', `Minimized ${decision.title}`)
          firePulse()
          return
        case 'close_window':
          closeTopWindow()
          pushDispatch('GESTURE', `Closed ${decision.title}`)
          firePulse()
          return
        case 'restore_window':
          activateSwitcherKey(decision.switcherKey)
          pushDispatch('GESTURE', `Restored ${decision.title}`)
          return
        case 'unstage_windows':
          setStaged(false)
          pushDispatch('GESTURE', 'Restored staged windows')
          firePulse()
          return
        case 'snap_window':
          applyWindowSnapZone(decision.target, decision.zone)
          return
        case 'cycle_focus':
          setWindowSwitcherOpen(false)
          setWindowSwitcherKey(null)
          activateSwitcherKey(decision.switcherKey)
          pushDispatch('GESTURE', `Focused ${decision.title}`)
          return
        case 'pinch_scale_window':
          applyFocusedWindowTransform(decision.target, 'pinch_scale', decision.scale)
          return
        case 'exit_field_only':
          setFieldOnly(false)
          firePulse()
          return
        case 'return_workspace_home':
          selectWorkspace(1)
          return
        case 'noop': {
          if (
            (activeOsTier === 'hearth' || activeOsTier === 'aitheros') &&
            !hasActiveWindow &&
            typeof document !== 'undefined' &&
            typeof window !== 'undefined'
          ) {
            const hearthFrame = document.querySelector<HTMLIFrameElement>('iframe[data-hearth-iframe="true"]')
            if (hearthFrame?.contentWindow) {
              try {
                hearthFrame.contentWindow.dispatchEvent(
                  new CustomEvent('uprize:gesture', { detail }),
                )
              } catch {
                /* cross-origin frame falls back to postMessage */
              }
              try {
                hearthFrame.contentWindow.postMessage(
                  { type: 'uprize:gesture', ...detail },
                  window.location.origin,
                )
              } catch {
                /* ignore cross-origin frame errors */
              }
            }
          }
          return
        }
      }
    },
    [
      activateSwitcherKey,
      activeOsTier,
      activeWinRef,
      adaptivePopoverOpen,
      applyFocusedWindowTransform,
      applyWindowSnapZone,
      brainOpen,
      closeTopWindow,
      copilotOpen,
      earthExpanded,
      extensionsOpen,
      fieldOnly,
      firePulse,
      focusedAiWindow,
      focusedBasicWindow,
      focusedChildHydraWindow,
      hasActiveWindow,
      hydraRailOpen,
      mcpUiOpen,
      minimizeTopWindow,
      onboardingOpen,
      pushDispatch,
      radialOpen,
      rolodexOpen,
      selectWorkspace,
      serverOobeOpen,
      showTaskBar,
      staged,
      switchableWindows,
      themePickerOpen,
      toggleBrain,
      toggleCopilot,
      toggleExtensions,
      toggleRolodex,
      windowSwitcherOpen,
      workspace,
      xrHudOpen,
    ],
  )

  const handleNativeGestureRef = useRef(handleNativeGesture)
  handleNativeGestureRef.current = handleNativeGesture

  // Subscribe once to universal `uprize:gesture` events (always live across all tiers & windows)
  useEffect(() => {
    return subscribeNativeGesture((detail) => {
      handleNativeGestureRef.current(detail)
    })
  }, [])

  // Clamp all floating windows smoothly on viewport resize so zero windows ever clip off-screen
  useEffect(() => {
    if (typeof window === 'undefined') return
    let rafId = 0
    const onResize = () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        setBasicWindows((prev) => {
          let changed = false
          const next = prev.map((w) => {
            if (w.maximized) return w
            const clamped = clampExistingWindowRect(w, isEmbedded, windowRectOpts)
            if (clamped !== w) changed = true
            return clamped
          })
          return changed ? next : prev
        })
        setChildHydraWindows((prev) => {
          let changed = false
          const next = prev.map((w) => {
            if (w.maximized) return w
            const clamped = clampExistingWindowRect(w, isEmbedded, windowRectOpts)
            if (clamped !== w) changed = true
            return clamped
          })
          return changed ? next : prev
        })
        setAiWindows((prev) => {
          let changed = false
          const next = prev.map((w) => {
            if (w.maximized) return w
            const clamped = clampExistingWindowRect(w, isEmbedded, windowRectOpts)
            if (clamped !== w) changed = true
            return clamped
          })
          return changed ? next : prev
        })
      })
    }
    window.addEventListener('resize', onResize)
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', onResize)
    }
  }, [isEmbedded, windowRectOpts])

  // Dismiss DarkGlass theme popover on outside pointer down
  useEffect(() => {
    if (!themePickerOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (themePickerRef.current && !themePickerRef.current.contains(e.target as Node)) {
        setThemePickerOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [themePickerOpen])

  // Live drag-to-edge smart snap preview & release commit across all floating OS/Hydra/AI windows
  const handleLayer1DragStartCapture = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      const target = e.target as HTMLElement | null
      if (!target || target.closest('button, input, textarea, select')) return
      const handle = target.closest('[data-uprize-drag-handle]')
      if (!handle) return
      const winSection = handle.closest<HTMLElement>('section[data-uprize-window]')
      const winAttr = winSection?.getAttribute('data-uprize-window')
      if (!winAttr) return
      const hydraHost = winSection?.closest<HTMLElement>('[data-hydra-win-key]')
      const hydraKey = hydraHost?.getAttribute('data-hydra-win-key')
      if (hydraKey) {
        const hw = tierChildHydraWindows.find((w) => w.key === hydraKey)
        if (!hw || hw.maximized) return
        activeDragSnapRef.current = { kind: 'hydra', id: hydraKey, pointerId: e.pointerId, zone: null }
        return
      }
      const aiMatch = tierAiWindows.find((w) => w.id === winAttr)
      if (aiMatch) {
        if (aiMatch.maximized) return
        activeDragSnapRef.current = { kind: 'ai', id: aiMatch.id, pointerId: e.pointerId, zone: null }
        return
      }
      const osMatch = tierBasicWindows.find((w) => w.id === winAttr)
      if (osMatch && !osMatch.maximized) {
        activeDragSnapRef.current = { kind: 'os', id: osMatch.id, pointerId: e.pointerId, zone: null }
      }
    },
    [tierAiWindows, tierBasicWindows, tierChildHydraWindows],
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onMove = (e: PointerEvent) => {
      const drag = activeDragSnapRef.current
      if (!drag || drag.pointerId !== e.pointerId) return
      const stageEl = layer1Ref.current
      if (!stageEl) return
      const rect = stageEl.getBoundingClientRect()
      const zone = detectWindowSnapZone(e.clientX, e.clientY, {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      })
      if (zone !== drag.zone) {
        drag.zone = zone
        setSnapPreviewZone(zone)
      }
    }
    const onEnd = (e: PointerEvent) => {
      const drag = activeDragSnapRef.current
      if (!drag || drag.pointerId !== e.pointerId) return
      activeDragSnapRef.current = null
      const commitZone = drag.zone
      setSnapPreviewZone(null)
      if (commitZone && e.type === 'pointerup') {
        const target = { kind: drag.kind, id: drag.id }
        window.requestAnimationFrame(() => {
          applyWindowSnapZone(target, commitZone)
        })
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
    }
  }, [applyWindowSnapZone])

  const localNodeOptIn = useLocalNodeOptIn()
  const [awdiveStatus, setAwdiveStatus] = useState<AwdiveLiveStatus>(OFFLINE_AWDIVE_STATUS)

  const applyNativeDriveTelemetry = useCallback((d?: NativeDriveState | null) => {
    if (!d || typeof d !== 'object') return
    const up = Boolean(d.up)
    if (!up) {
      setAwdiveStatus((prev) => {
        const next: AwdiveLiveStatus = {
          ...prev,
          online: false,
          active: false,
          pausedTakeover: false,
          listening: false,
          state: 'offline',
          statusText: String(d.status_text || 'Offline'),
        }
        return recordsEqual(prev, next) ? prev : next
      })
      return
    }
    const rawState = String(d.state || '').toLowerCase()
    const rawMode = String(d.mode || 'drive').toLowerCase()
    const active = Boolean(d.active) || rawState === 'driving' || rawState === 'guiding'
    const pausedTakeover = Boolean(d.paused || d.paused_takeover) || rawState === 'paused'
    const listening = Boolean(d.listening) || rawState === 'listening'
    const state: AwdiveLiveStatus['state'] = pausedTakeover
      ? 'paused'
      : active && (rawMode === 'guide' || rawState === 'guiding')
        ? 'guiding'
        : active
          ? 'driving'
          : listening
            ? 'listening'
            : 'ready'
    setAwdiveStatus((prev) => {
      const next: AwdiveLiveStatus = {
        ...prev,
        online: true,
        active,
        pausedTakeover,
        listening,
        mode: rawMode === 'guide' || rawState === 'guiding' ? 'guide' : 'drive',
        step: Number(d.step || 0),
        phase: rawState || (active ? 'running' : 'idle'),
        state,
        goal: String(d.goal || ''),
        statusText: String(d.status_text || ''),
        osBrand: String(d.os_brand || prev.osBrand || 'UprizeOS'),
        uiShell: String(d.ui_shell || prev.uiShell || 'uprizeos'),
      }
      return recordsEqual(prev, next) ? prev : next
    })
  }, [])

  // Mirror live Drive status pushed from native LayerShell `uprize:os-state`
  useEffect(() => {
    if (nativeOsState?.drive) {
      applyNativeDriveTelemetry(nativeOsState.drive)
    }
  }, [nativeOsState?.drive, applyNativeDriveTelemetry])

  const refreshAwdiveStatus = useCallback(async () => {
    const tel = await fetchLocalTelemetry()
    if (tel?.drive) {
      applyNativeDriveTelemetry(tel.drive)
      return
    }
    const st = await probeAwdiveStatus(1200)
    setAwdiveStatus((prev) => (recordsEqual(prev, st) ? prev : st))
  }, [applyNativeDriveTelemetry])

  useEffect(() => {
    if (!localNodeOptIn) {
      setAwdiveStatus((prev) => (recordsEqual(prev, OFFLINE_AWDIVE_STATUS) ? prev : OFFLINE_AWDIVE_STATUS))
      return
    }
    let cancelled = false
    const poll = async (): Promise<boolean> => {
      const tel = await fetchLocalTelemetry()
      if (cancelled) return true
      if (tel?.drive) {
        applyNativeDriveTelemetry(tel.drive)
        return Boolean(tel.drive.up)
      }
      const st = await probeAwdiveStatus(1100)
      if (cancelled) return true
      setAwdiveStatus((prev) => (recordsEqual(prev, st) ? prev : st))
      return st.online
    }
    const handle = scheduleVisibilityAwareInterval(poll, {
      intervalMs: 6000,
      immediate: true,
      hiddenMode: 'pause',
      preventOverlap: true,
      backoffOnError: true,
      maxBackoffMs: 30_000,
    })
    return () => {
      cancelled = true
      handle.stop()
    }
  }, [localNodeOptIn, applyNativeDriveTelemetry])

  const dispatchDriveModeAction = useCallback(
    async (action: 'drive' | 'guide' | 'voice' | 'toggle' | 'stop', prompt?: string): Promise<boolean> => {
      const clean = (prompt || '').trim()
      const ctx = contextEnvelopeRef.current
      dispatchContextEvent({ type: 'step', kind: 'drive', summary: `${action}${clean ? `: ${clean.slice(0, 60)}` : ''}` })
      const localRes = await postLocalDriveAction(action, clean || undefined, { context_envelope: ctx })
      let dispatched = localRes.ok
      let errMsg = localRes.error
      if (!dispatched) {
        const mapped = action === 'drive' ? 'drive' : action
        const directRes = await sendAwdiveAction(
          mapped,
          clean ? { prompt: clean, goal: clean, context_envelope: ctx } : { context_envelope: ctx },
          undefined,
          { userInitiated: true, context_envelope: ctx },
        )
        dispatched = directRes.ok
        errMsg = directRes.error || localRes.error
      }
      if (!dispatched && (action === 'toggle' || action === 'stop')) {
        const msg = errMsg || 'Local Drive assistant offline'
        setDriveWhisperNote(`Drive: ${msg}`)
        pushDispatch('DRIVE ERR', msg)
        setTimeout(() => setDriveWhisperNote(''), 4000)
      }
      void refreshAwdiveStatus()
      return dispatched
    },
    [dispatchContextEvent, pushDispatch, refreshAwdiveStatus],
  )

  useEffect(() => {
    dispatchDriveRef.current = dispatchDriveModeAction
  }, [dispatchDriveModeAction])

  const handleAwdiveToggle = useCallback(() => {
    void dispatchDriveModeAction('toggle')
  }, [dispatchDriveModeAction])

  const handleAwdiveGuide = useCallback((goal?: string) => {
    void dispatchDriveModeAction('guide', goal)
  }, [dispatchDriveModeAction])

  const handleAwdiveVoice = useCallback(() => {
    if (composerMode === 'spatial' || !awdiveStatus.online) {
      triggerVoice()
      return
    }
    setDriveWhisperNote('Listening for Drive voice command…')
    pushDispatch('DRIVE', 'Voice barge-in toggled')
    firePulse()
    void dispatchDriveModeAction('voice').then((ok) => {
      if (!ok) {
        setDriveWhisperNote('Local Drive assistant offline — using browser voice (Alt+V)')
        triggerVoice()
      }
    })
    setTimeout(() => setDriveWhisperNote(''), 4000)
  }, [awdiveStatus.online, composerMode, dispatchDriveModeAction, firePulse, pushDispatch, triggerVoice])

  const handleAwdiveStop = useCallback(() => {
    setDriveWhisperNote('')
    pushDispatch('DRIVE', 'Stopped active Drive session')
    void dispatchDriveModeAction('stop')
  }, [dispatchDriveModeAction, pushDispatch])

  const handleAwdiveRun = useCallback((goal: string, mode: 'drive' | 'guide' = 'drive') => {
    const clean = goal.trim()
    setDriveWhisperNote(
      mode === 'guide'
        ? clean
          ? `◎ Guiding · ${clean}`
          : '◎ Opening Guide on screen…'
        : clean
          ? `◎ Driving · ${clean}`
          : '◎ Opening Drive HUD…',
    )
    pushDispatch(mode === 'guide' ? 'GUIDE' : 'DRIVE', clean || `Opened ${mode} HUD`)
    firePulse()
    void dispatchDriveModeAction(mode, clean || undefined).then((ok) => {
      if (!ok) {
        const msg = 'Local Drive assistant offline — start Drive locally or switch to Spatial / Copilot'
        setDriveWhisperNote(msg)
        pushDispatch('DRIVE', msg)
      }
    })
    setTimeout(() => setDriveWhisperNote(''), 4500)
  }, [dispatchDriveModeAction, firePulse, pushDispatch])

  const handlePromptSubmit = useCallback(
    (e?: React.FormEvent) => {
      if (e) e.preventDefault()
      const q = promptInput.trim()
      if (composerMode === 'drive' || composerMode === 'guide') {
        setPromptInput('')
        handleAwdiveRun(q, composerMode)
        return
      }
      if (!q) return
      setPromptInput('')
      executeUtterance(q, 'keyboard')
    },
    [composerMode, executeUtterance, handleAwdiveRun, promptInput],
  )

  const composerPlaceholder =
    composerMode === 'drive'
      ? 'Tell Drive what to do on your screen...'
      : composerMode === 'guide'
        ? 'Ask Guide to walk you through anything...'
        : isPureBusinessUprize
          ? "Ask UprizeOS — e.g. 'Morning Brief', 'open CRM'..."
          : 'Speak (Alt+V) or describe any app to build live...'

  const handleSwitchStage = useCallback(
    async (target: ProgressionStageId) => {
      if (stageSwitching !== null) return
      setWorkspace(1)
      setEarthExpanded(false)
      setRolodexOpen(false)
      setRadialOpen(false)
      setHydraRailOpen(false)
      setFieldOnly(false)
      setStaged(false)

      const isPaidCommercialTier = target === 'aitheros' || target === 'uprizeos' || target === 'fairies'

      // On desktop hosts, enforce fail-closed HTTP 402 entitlement checks for paid tiers before mutating active shell state.
      if (isDesktopHostOrigin() && isPaidCommercialTier) {
        setStageSwitching(target)
        const res = await switchNativeStage(target)
        setStageSwitching(null)
        if (res.entitlementRequired && res.entitlement) {
          setEditionsFocusTier(res.entitlement.targetTier)
          setEditionsEntitlementError(res.entitlement)
          setEditionsOpen(true)
          pushDispatch('LICENSE', res.entitlement.message)
          firePulse()
          return
        }
        if (!res.ok && res.error) {
          pushDispatch('STAGE', res.error)
          firePulse()
          return
        }
      }

      setEditionsEntitlementError(null)
      lastLocalTierSwitchRef.current = Date.now()
      if (target === 'aitheros') {
        setActiveOsTier('aitheros')
        setShellMode('workspace')
        setAppearance((cur) => (cur === 'hearth' ? 'aither' : cur))
        emitParentTierChanged('aitheros')
        pushDispatch(
          'STAGE',
          isDesktopHostOrigin()
            ? 'Switched to ◈ AitherOS — Developers & Builders OS'
            : 'Previewing ◈ AitherOS (Premium Commercial Upgrade · $29/mo · $249 outright)',
        )
        firePulse()
        return
      }
      if (target === 'uprizeos') {
        setActiveOsTier('uprizeos')
        setShellMode('hydra')
        setAppearance((cur) => (cur === 'hearth' ? 'aither' : cur))
        emitParentTierChanged('uprizeos')
        pushDispatch(
          'STAGE',
          isDesktopHostOrigin()
            ? 'Switched to ▲ UprizeOS — Business & Enterprise Hydra OS'
            : 'Previewing ▲ UprizeOS (Premium Commercial Upgrade · $99/mo · $999 outright · unlimited seats/node)',
        )
        firePulse()
        return
      }
      if (target === 'hearth') {
        setActiveOsTier('hearth')
        setShellMode('workspace')
        if (typeof document !== 'undefined') {
          document.documentElement.dataset.appearance = 'hearth'
          document.documentElement.dataset.osTier = 'hearth'
        }
        setAppearance('hearth')
        emitParentTierChanged('homeos')
        pushDispatch('STAGE', 'Switched to ✿ HearthOS — Free Forever Personal Desktop')
      } else if (target === 'fairies') {
        setActiveOsTier('fairies')
        setShellMode('workspace')
        if (typeof document !== 'undefined') {
          document.documentElement.dataset.osTier = 'fairies'
        }
        emitParentTierChanged('fairies')
        pushDispatch(
          'STAGE',
          isDesktopHostOrigin()
            ? 'Switched to ✦ FAIRIES — Spatial Cluster OS'
            : 'Previewing ✦ FAIRIES (Premium Commercial Upgrade · $499/mo · $2,999 outright/node)',
        )
      } else {
        setShellMode('zen')
        emitParentTierChanged('zen')
        pushDispatch('STAGE', 'Switched to ◎ Zen Mode — OpenAW Distraction-Free Focus')
      }
      firePulse()
      if (isDesktopHostOrigin() && !isPaidCommercialTier) {
        setStageSwitching(target)
        const res = await switchNativeStage(target)
        setStageSwitching(null)
        if (!res.ok && res.error) {
          pushDispatch('STAGE', res.error)
        }
      }
    },
    [emitParentTierChanged, firePulse, pushDispatch, stageSwitching],
  )

  useEffect(() => {
    handleSwitchStageRef.current = handleSwitchStage
  }, [handleSwitchStage])

  const handleAwdiveTogglePrivacy = useCallback(() => {
    void sendAwdiveAction(
      'privacy',
      { toggle: true, context_envelope: contextEnvelopeRef.current },
      undefined,
      { userInitiated: true, context_envelope: contextEnvelopeRef.current },
    ).then((res) => {
      if (!res.ok) {
        pushDispatch('PRIVACY ERR', res.error || 'Local Drive assistant offline')
      } else {
        void refreshAwdiveStatus()
      }
    })
  }, [pushDispatch, refreshAwdiveStatus])

  // Arrange all open UprizeOS windows into a clean 70° FOV spatial arc (zero overlap)
  const spreadWindowsInXrArc = useCallback(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1920
    const vh = typeof window !== 'undefined' ? window.innerHeight : 1200
    const safeX = xrOptics.fovSafeMargin ? 38 : 16
    const safeTop = 18
    const availW = Math.max(640, vw - safeX * 2)
    const availH = Math.max(420, vh - 160)
    const openBasic = basicWindows.filter((w) => !w.minimized)
    const openAi = aiWindows.filter((w) => !w.minimized)
    const total = openBasic.length + openAi.length
    if (total === 0) {
      openBasicWindow('terminal')
      return
    }
    const cols = Math.min(3, total)
    const gap = 14
    const colW = Math.floor((availW - gap * (cols - 1)) / cols)
    let idx = 0
    setBasicWindows((prev) =>
      prev.map((w) => {
        if (w.minimized) return w
        const col = idx % cols
        const row = Math.floor(idx / cols)
        idx++
        return {
          ...w,
          maximized: false,
          x: safeX + col * (colW + gap),
          y: safeTop + row * 48,
          w: Math.max(360, colW),
          h: Math.min(availH - row * 48, 660),
        }
      }),
    )
    setAiWindows((prev) =>
      prev.map((w) => {
        if (w.minimized) return w
        const col = idx % cols
        const row = Math.floor(idx / cols)
        idx++
        return {
          ...w,
          maximized: false,
          x: safeX + col * (colW + gap),
          y: safeTop + row * 48,
          w: Math.max(360, colW),
          h: Math.min(availH - row * 48, 660),
        }
      }),
    )
    firePulse()
  }, [aiWindows, basicWindows, firePulse, openBasicWindow, xrOptics.fovSafeMargin])

  const executeXrAction = useCallback(
    (action: string, payload?: Record<string, unknown>) => {
      if (action === 'uprize.copilot') { setCopilotOpen(true); firePulse(); return }
      if (action === 'uprize.voice') { triggerVoice(); return }
      if (action === 'uprize.radial') { setRolodexOpen(false); setRadialOpen((v) => !v); firePulse(); return }
      if (action === 'uprize.brain') { setBrainOpen(true); firePulse(); return }
      if (action === 'uprize.files') { openBasicWindow('files'); return }
      if (action === 'uprize.terminal') { openBasicWindow('terminal'); return }
      if (action === 'uprize.browser') { openBasicWindow('browser'); return }
      if (action === 'uprize.settings') { openBasicWindow('settings'); return }
      if (action === 'uprize.crm') { openBasicWindow('salescompel'); return }
      if (action === 'uprize.proton') { openBasicWindow('proton'); return }
      if (action === 'uprize.workos') { openBasicWindow('workos'); return }
      if (action === 'uprize.mcp_ui') { setMcpUiOpen(true); return }
      if (action === 'uprize.ws1') { selectWorkspace(1); return }
      if (action === 'uprize.ws2') { selectWorkspace(2); return }
      if (action === 'uprize.ws3') { selectWorkspace(3); return }
      if (action === 'uprize.ws4') { selectWorkspace(4); return }
      if (action === 'uprize.spread_arc') { spreadWindowsInXrArc(); return }
      if (action === 'uprize.agent_do') {
        const prompt = typeof payload?.prompt === 'string' ? payload.prompt : ''
        if (prompt) {
          handleAwdiveRun(prompt, 'drive')
        } else {
          setCopilotOpen(true)
          void sendLocalXrGesture('agent.do')
        }
        firePulse()
        return
      }
      if (action === 'uprize.macro.focus_code') {
        setCopilotOpen(true)
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800
        const safeX = xrOptics.fovSafeMargin ? 38 : 18
        const z = ++nextZRef.current
        setBasicWindows((prev) => {
          const hasTerm = prev.some((w) => w.id === 'terminal')
          const sz = BASIC_SIZES.terminal
          const next = hasTerm
            ? prev.map((w) =>
                w.id === 'terminal'
                  ? { ...w, minimized: false, maximized: false, x: safeX, y: 22, w: Math.min(720, Math.max(400, Math.floor((vw - safeX * 2) * 0.56))), h: Math.min(640, vh - 160), z }
                  : w,
              )
            : [
                ...prev,
                {
                  id: 'terminal' as BasicWindowId,
                  title: BASIC_TITLES.terminal,
                  minimized: false,
                  maximized: false,
                  x: safeX,
                  y: 22,
                  w: Math.min(sz.w, Math.max(400, Math.floor((vw - safeX * 2) * 0.56))),
                  h: Math.min(sz.h, vh - 160),
                  z,
                },
              ]
          return next
        })
        setActiveWinRef({ kind: 'os', id: 'terminal' })
        dispatchContextEvent({
          type: 'window_focus',
          window: { id: 'terminal', title: BASIC_TITLES.terminal, app_id: 'terminal', backend: 'basic' },
        })
        pushDispatch('XR MACRO', 'Focus Code: Terminal + Copilot arranged')
        firePulse()
        return
      }
      if (action === 'xr.void_focus') {
        updateXrOptics({ enabled: true, backdrop: 'void_focus' })
        return
      }
      if (action === 'xr.cycle_backdrop') {
        const order: XrBackdropMode[] = ['prism_clear', 'spatial_swarm', 'void_focus']
        const next = order[(order.indexOf(xrOptics.backdrop) + 1) % order.length]
        updateXrOptics({ enabled: true, backdrop: next })
        return
      }
      if (action === 'host.virtual_monitor_add') {
        void setLocalXrDisplayMode('virtual-add').then((ok) => {
          pushDispatch('XR', ok ? 'Virtual display requested' : 'Local XR host offline — in-browser layout active')
        })
        return
      }
      if (action === 'host.window.snap_left' || action === 'host.window.snap_right') {
        const isLeft = action === 'host.window.snap_left'
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800
        const halfW = Math.max(360, Math.floor((vw - 36) / 2))
        const targetX = isLeft ? 12 : Math.max(12, vw - halfW - 12)
        const targetH = Math.max(320, vh - 150)
        if (focusedAiWindow) {
          setAiWindows((p) =>
            p.map((w) =>
              w.id === focusedAiWindow.id ? { ...w, maximized: false, minimized: false, x: targetX, y: 16, w: halfW, h: targetH } : w,
            ),
          )
          pushDispatch('XR SNAP', `${focusedAiWindow.title} snapped ${isLeft ? 'left' : 'right'}`)
        } else if (focusedBasicWindow) {
          setBasicWindows((p) =>
            p.map((w) =>
              w.id === focusedBasicWindow.id ? { ...w, maximized: false, minimized: false, x: targetX, y: 16, w: halfW, h: targetH } : w,
            ),
          )
          pushDispatch('XR SNAP', `${focusedBasicWindow.title} snapped ${isLeft ? 'left' : 'right'}`)
        } else {
          pushDispatch('XR SNAP', 'No focused window to snap')
        }
        if (canReachLocalXrHub()) {
          void sendLocalXrGesture(action.slice(5))
        }
        firePulse()
        return
      }
      if (action === 'host.window.maximize') {
        if (focusedAiWindow) {
          setAiWindows((p) => p.map((w) => (w.id === focusedAiWindow.id ? { ...w, maximized: !w.maximized } : w)))
        } else if (focusedBasicWindow) {
          setBasicWindows((p) => p.map((w) => (w.id === focusedBasicWindow.id ? { ...w, maximized: !w.maximized } : w)))
        }
        if (canReachLocalXrHub()) void sendLocalXrGesture('window.maximize')
        firePulse()
        return
      }
      if (action === 'host.window.minimize') {
        if (focusedAiWindow) {
          setAiWindows((p) => p.map((w) => (w.id === focusedAiWindow.id ? { ...w, minimized: true } : w)))
        } else if (focusedBasicWindow) {
          setBasicWindows((p) => p.map((w) => (w.id === focusedBasicWindow.id ? { ...w, minimized: true } : w)))
        }
        if (canReachLocalXrHub()) void sendLocalXrGesture('window.minimize')
        firePulse()
        return
      }
      if (action === 'host.mission_control') {
        spreadWindowsInXrArc()
        if (canReachLocalXrHub()) void sendLocalXrGesture('mission_control')
        return
      }
      if (action.startsWith('host.')) {
        void sendLocalXrGesture(action.slice(5)).then((ok) => {
          pushDispatch('XR', ok ? `Sent ${action.slice(5)}` : `${action.slice(5)} requires local XR host`)
        })
      }
    },
    [
      dispatchContextEvent,
      firePulse,
      focusedAiWindow,
      focusedBasicWindow,
      handleAwdiveRun,
      openBasicWindow,
      pushDispatch,
      selectWorkspace,
      spreadWindowsInXrArc,
      triggerVoice,
      updateXrOptics,
      xrOptics.backdrop,
      xrOptics.fovSafeMargin,
    ],
  )

  useEffect(() => {
    spreadArcRef.current = spreadWindowsInXrArc
    executeXrRef.current = executeXrAction
  }, [executeXrAction, spreadWindowsInXrArc])

  // Global 3F/4F touch swipe recognizer on the spatial canvas when XR Glass Mode is active
  const xrCanvasTouchRef = useRef<{ count: number; x: number; y: number } | null>(null)
  const onXrCanvasTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (!xrOptics.enabled || e.touches.length < 3) return
      const t = e.touches[0]
      xrCanvasTouchRef.current = { count: e.touches.length, x: t.clientX, y: t.clientY }
    },
    [xrOptics.enabled],
  )
  const onXrCanvasTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const start = xrCanvasTouchRef.current
      if (!xrOptics.enabled || !start || e.touches.length > 0) return
      xrCanvasTouchRef.current = null
      const t = e.changedTouches[0]
      if (!t) return
      const swipe = classifyMultiSwipe(start.count, t.clientX - start.x, t.clientY - start.y)
      if (!swipe) return
      if (swipe === 'workspace.next') selectWorkspace((workspace === 4 ? 1 : workspace + 1) as UprizeWorkspaceId)
      else if (swipe === 'workspace.prev') selectWorkspace((workspace === 1 ? 4 : workspace - 1) as UprizeWorkspaceId)
      else if (swipe === 'mission_control') spreadWindowsInXrArc()
      else if (swipe === 'stage.toggle') setRadialOpen((v) => !v)
      void sendLocalXrGesture(swipe)
    },
    [selectWorkspace, spreadWindowsInXrArc, workspace, xrOptics.enabled],
  )

  const driveBusy = Boolean(
    awdiveStatus.active || awdiveStatus.listening || awdiveStatus.pausedTakeover,
  )
  const driveWhisperText = (() => {
    if (awdiveStatus.pausedTakeover) {
      return '⏸ Drive Paused (Mouse Takeover)'
    }
    if (awdiveStatus.active && awdiveStatus.mode === 'guide') {
      const stepPart = awdiveStatus.step ? `Step ${awdiveStatus.step}` : 'Active'
      const goalPart = awdiveStatus.goal ? ` · ${awdiveStatus.goal}` : ''
      return `◎ Guiding · ${stepPart}${goalPart}`
    }
    if (awdiveStatus.active) {
      const stepPart = awdiveStatus.step ? `Step ${awdiveStatus.step}` : 'Active'
      const goalPart = awdiveStatus.goal ? ` · ${awdiveStatus.goal}` : ''
      return `◎ Driving · ${stepPart}${goalPart}`
    }
    if (awdiveStatus.listening) {
      return 'Drive Listening · Speak your request…'
    }
    return driveWhisperNote
  })()

  return (
    <div
      id="uprize-desktop-root"
      data-awdive-bridge={UPRIZE_AWDIVE_BRIDGE_MARKER}
      data-native-active-app={nativeOsState?.activeApp || undefined}
      data-xr-glass-active={xrGlassMode ? 'true' : undefined}
      onTouchStart={onXrCanvasTouchStart}
      onTouchEnd={onXrCanvasTouchEnd}
      className="relative h-full w-full overflow-hidden bg-[#030508] text-slate-100 select-none"
      style={{ fontFamily: 'Inter, system-ui, sans-serif' }}
      onContextMenu={(e) => {
        if (!hasActiveWindow && !rolodexOpen && !earthExpanded) {
          e.preventDefault()
          setRadialOpen((v) => !v)
          firePulse()
        }
      }}
    >
      {/* LAYER 0: 1:1 WAYBAR TOP SYSTEM BAR (34px, hidden when embedded in openaw.org iframe) */}
      {!isEmbedded && (
      <WaybarTopBar
        accentHex={effectiveAccentHex}
        workspace={workspace}
        shellMode={shellMode}
        dateTimeText={clockText}
        openWindows={waybarWindows}
        voiceListening={voiceListening}
        voiceTranscript={voiceTranscript}
        ttsEnabled={ttsEnabled}
        fieldOnly={fieldOnly}
        activeAgentsCount={workSummary.activeCount}
        totalBeadsCount={workSummary.totalBeads}
        computePct={compute.computePct}
        taskCount={activeTaskCount}
        densityLabel={densityLabel}
        fps={gpuStats.fps}
        sceneName={activeSceneMeta.name}
        rolodexOpen={rolodexOpen}
        radialOpen={radialOpen}
        copilotOpen={copilotOpen}
        onSelectWorkspace={selectWorkspace}
        onSpawnDynamicApp={() => {
          setWorkspace(1)
          setStaged(true)
          setFieldOnly(false)
          setTimeout(() => promptRef.current?.focus(), 30)
        }}
        onSelectShellMode={setShellMode}
        onOpenFiles={() => openBasicWindow('files')}
        onOpenTerminal={() => openBasicWindow('terminal')}
        onOpenBrowser={() => openBasicWindow('browser')}
        onOpenSettings={() => openBasicWindow('settings')}
        onFocusWindow={focusWindowById}
        onToggleVoice={triggerVoice}
        onToggleTts={() => setTtsEnabled((v) => !v)}
        onToggleFieldOnly={() => { if (workspace === 1) setFieldOnly((v) => !v) }}
        onToggleRolodex={() => toggleRolodex()}
        onToggleRadial={() => { setRolodexOpen(false); setRadialOpen((v) => !v); firePulse() }}
        onToggleCopilot={() => toggleCopilot()}
        onOpenTaskDrawer={openTaskComposer}
        onOpenOnboarding={openOnboarding}
        onCycleDensity={cycleDensity}
        onCycleScene={cycleScene}
        onShowDesktop={showDesktop}
        awdiveStatus={awdiveStatus}
        onAwdiveToggle={handleAwdiveToggle}
        onAwdiveGuide={handleAwdiveGuide}
        onAwdiveVoice={handleAwdiveVoice}
        onAwdiveStop={handleAwdiveStop}
        onAwdiveRun={handleAwdiveRun}
        onAwdiveTogglePrivacy={handleAwdiveTogglePrivacy}
        onAwdiveRefresh={() => { void refreshAwdiveStatus() }}
        quotaLabel={formatQuotaPillLabel(quotaSnap)}
        quotaTitle={`Usage: ${quotaSnap.local.requests} req · ${quotaSnap.local.tokens_est} tok · ${quotaSnap.sovereign_pct}% $0`}
        onOpenBackends={() => {
          setExtensionsTab('backends')
          toggleExtensions(true)
        }}
        onOpenServerManager={() => openBasicWindow('server_manager')}
        onOpenServerOobe={() => setServerOobeOpen(true)}
        onOpenA2aStudio={() => {
          setA2aLaunchCmd({ nonce: Date.now(), tab: 'a2a' })
          openBasicWindow('a2a_studio')
        }}
        onOpenConnectWorkspace={() => openConnectWorkspace('aither_stack')}
        onOpenEditions={(tier) => openEditionsModal(tier)}
        activeOsTier={activeOsTier}
        onSelectOsTier={(tier) => void handleSwitchStage(tier)}
        pulseStatus={pulseVital}
      />
      )}

      {/* LAYER 0: FULL-BLEED 1M-PARTICLE LIVING SWARM WALLPAPER (Active ONLY on FAIRIES Spatial OS) */}
      <div
        data-uprize-fullbleed-canvas="true"
        data-particles-active={isSpatialParticleTier ? 'true' : 'false'}
        className={`pointer-events-auto absolute inset-0 z-0 transition-opacity duration-500 ${
          workspace !== 2 && isSpatialParticleTier && !(xrGlassMode && xrOptics.backdrop === 'void_focus')
            ? 'opacity-100'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        {!nativeHidden && isSpatialParticleTier && workspace !== 2 && !(xrGlassMode && xrOptics.backdrop === 'void_focus') && (
        <AetherParticleField
          scene={sceneId}
          particleCount={density}
          accentHex={xrGlassMode ? '#38BDF8' : effectiveAccentHex}
          secondaryHex={SECONDARY_HEX}
          intensity={
            !isSpatialParticleTier
              ? 0
              : xrGlassMode && xrOptics.backdrop === 'prism_clear'
                ? 0.34
                : hasActiveWindow
                  ? 0.38
                  : fieldOnly
                    ? 1.18
                    : xrGlassMode
                      ? 0.85
                      : 1.0
          }
          interactive={!hasActiveWindow && isSpatialParticleTier}
          hoverField={!hasActiveWindow && isSpatialParticleTier}
          dragMode="push"
          pulseNonce={pulseNonce}
          hubs={gpuHubs}
          swarmActivity={
            !isSpatialParticleTier
              ? 0
              : voiceListening || generatingUi
                ? 0.96
                : Math.min(1, 0.3 + compute.llmInFlight * 0.14)
          }
          onStats={handleGpuStats}
        />
        )}
      </div>

      {/* UprizeOS Calm Matte Obsidian Backdrop (Full Spatial UI stays active on top — minus the 1M particles!) */}
      {!isSpatialParticleTier && (
        <div
          data-hydra-desk-backdrop="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(circle_at_53%_48%,rgba(56,189,248,0.09),transparent_48%),linear-gradient(180deg,#07080B_0%,#050609_100%)]"
        />
      )}

      {/* ALWAYS-VISIBLE OPEN / MINIMIZED WINDOWS RESTORE STRIP (Standalone + ?embed=1 whenever any window exists and bottom Adaptive Bar isn't already hosting the window tray) */}
      {workspaceChrome.showWindowStrip && (
        <div
          data-uprize-window-strip="true"
          role="region"
          aria-label="Open and minimized windows"
          style={{
            background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)',
            borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))',
          }}
          className={`pointer-events-auto absolute inset-x-0 flex h-[38px] items-center justify-between gap-2 border-b px-2.5 backdrop-blur-md ${
            isEmbedded ? 'top-0 z-[46]' : 'top-[var(--awnix-top-inset,34px)] z-[44]'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="hidden shrink-0 items-center gap-1 rounded-[var(--dg-radius-xs,6px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-elevated,#141824)]/70 px-1.5 py-0.5 font-mono text-[10px] text-[var(--dg-fg-dim,#94a3b8)] sm:inline-flex">
              <Layers className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" />
              <span className="dg-tabular">{waybarWindows.length}</span>
            </span>
            {waybarWindows.map((w) => {
              const isMin = Boolean(w.minimized)
              const isFoc = Boolean(w.focused && !isMin)
              return (
                <div
                  key={`${w.kind}:${w.id}`}
                  className={`inline-flex shrink-0 items-center rounded-[var(--dg-radius-sm,8px)] border transition-colors duration-[140ms] ${
                    isFoc
                      ? 'border-[color-mix(in_srgb,var(--dg-accent,#38bdf8)_55%,transparent)] bg-[color-mix(in_srgb,var(--dg-accent,#38bdf8)_14%,transparent)] text-[var(--dg-fg,#f1f5f9)]'
                      : isMin
                        ? 'border-[var(--dg-glass-border-subtle,rgba(255,255,255,0.06))] bg-[var(--dg-bg-deep,#07080b)]/75 text-[var(--dg-muted,#7b8ba1)] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))] hover:text-[var(--dg-fg,#f1f5f9)]'
                        : 'border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-elevated,#141824)]/60 text-[var(--dg-fg-dim,#94a3b8)] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))] hover:text-[var(--dg-fg,#f1f5f9)]'
                  }`}
                >
                  <button
                    type="button"
                    data-window-pill={`${w.kind}:${w.id}`}
                    aria-pressed={isFoc}
                    title={isMin ? `Restore ${w.title}` : isFoc ? `Minimize ${w.title}` : `Focus ${w.title}`}
                    onClick={() => focusWindowById(w.id, w.kind)}
                    className="flex items-center gap-1.5 px-2 py-1 text-[11px]"
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        isFoc
                          ? 'bg-[var(--dg-accent,#38bdf8)]'
                          : isMin
                            ? 'bg-[var(--dg-warn,#f5a642)]/70'
                            : 'bg-[var(--dg-good,#34d399)]/80'
                      }`}
                    />
                    {w.kind === 'ai' ? (
                      <Sparkles className="h-3 w-3 shrink-0 text-[var(--dg-accent,#38bdf8)]" />
                    ) : w.id === 'server_manager' ? (
                      <Server className="h-3 w-3 shrink-0 text-[var(--dg-accent,#38bdf8)]" />
                    ) : w.id === 'connect_workspace' ? (
                      <Plug className="h-3 w-3 shrink-0 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                    ) : w.id === 'terminal' ? (
                      <Terminal className="h-3 w-3 shrink-0 text-[var(--dg-accent,#38bdf8)]" />
                    ) : (
                      <Layers className="h-3 w-3 shrink-0 text-[var(--dg-fg-dim,#94a3b8)]" />
                    )}
                    <span className="max-w-[130px] truncate font-medium">{w.title}</span>
                    {isMin && (
                      <span className="rounded-[var(--dg-radius-xs,6px)] bg-amber-500/12 px-1 py-0.5 font-mono text-[8.5px] uppercase text-[var(--dg-warn,#f5a642)]">
                        Min
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={`Close ${w.title}`}
                    title={`Close ${w.title}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      closeWindowById(w.id, w.kind)
                    }}
                    className="mr-1 rounded-[var(--dg-radius-xs,6px)] p-0.5 text-[var(--dg-muted,#7b8ba1)] transition-colors duration-[140ms] hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )
            })}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {hasActiveWindow && (
              <>
                <button
                  type="button"
                  onClick={() => snapFocusedWindow('left')}
                  title="Snap active window to Left Half (Alt+←)"
                  aria-label="Snap active window left"
                  className="hidden h-7 w-7 items-center justify-center rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-elevated,#141824)]/60 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))] hover:text-[var(--dg-fg,#f1f5f9)] md:inline-flex"
                >
                  <PanelLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  onClick={() => snapFocusedWindow('right')}
                  title="Snap active window to Right Half (Alt+→)"
                  aria-label="Snap active window right"
                  className="hidden h-7 w-7 items-center justify-center rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-elevated,#141824)]/60 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))] hover:text-[var(--dg-fg,#f1f5f9)] md:inline-flex"
                >
                  <PanelRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => openBasicWindow('terminal')}
              title="Open or restore Terminal Shell"
              className="inline-flex items-center gap-1 rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-elevated,#141824)]/60 px-2 py-1 font-mono text-[10.5px] text-[var(--dg-fg,#f1f5f9)] transition-colors duration-[140ms] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))]"
            >
              <Terminal className="h-3 w-3 text-[var(--dg-accent,#38bdf8)]" />
              <span className="hidden sm:inline">Shell</span>
            </button>
            <button
              type="button"
              title={visibleBasicWindows.length > 0 || visibleAiWindows.length > 0 || visibleChildHydraWindows.length > 0 ? 'Minimize all windows to show Desktop (Alt+D)' : 'Restore minimized windows'}
              onClick={() => {
                if (visibleBasicWindows.length > 0 || visibleAiWindows.length > 0 || visibleChildHydraWindows.length > 0) {
                  setStaged(false)
                  setBasicWindows((prev) => prev.map((w) => ((w.ownerTier ?? 'uprizeos') === activeOsTier ? { ...w, minimized: true } : w)))
                  setChildHydraWindows((prev) => prev.map((w) => ((w.ownerTier ?? 'uprizeos') === activeOsTier ? { ...w, minimized: true } : w)))
                  setAiWindows((prev) => prev.map((w) => ((w.ownerTier ?? 'uprizeos') === activeOsTier ? { ...w, minimized: true } : w)))
                  setActiveWinRef(null)
                  dispatchContextEvent({ type: 'window_clear' })
                } else {
                  setStaged(false)
                  setBasicWindows((prev) => prev.map((w) => ((w.ownerTier ?? 'uprizeos') === activeOsTier ? { ...clampExistingWindowRect(w, isEmbedded, windowRectOpts), minimized: false } : w)))
                  setChildHydraWindows((prev) => prev.map((w) => ((w.ownerTier ?? 'uprizeos') === activeOsTier ? { ...clampExistingWindowRect(w, isEmbedded, windowRectOpts), minimized: false } : w)))
                  setAiWindows((prev) => prev.map((w) => ((w.ownerTier ?? 'uprizeos') === activeOsTier ? { ...clampExistingWindowRect(w, isEmbedded, windowRectOpts), minimized: false } : w)))
                }
                firePulse()
              }}
              className="inline-flex items-center rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-elevated,#141824)]/60 px-2 py-1 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))] hover:text-[var(--dg-fg,#f1f5f9)]"
            >
              {visibleBasicWindows.length > 0 || visibleAiWindows.length > 0 || visibleChildHydraWindows.length > 0 ? 'Desktop' : 'Restore'}
            </button>
          </div>
        </div>
      )}

      {/* LAYER 1: DESKTOP WORKSPACE (Safe-area inset clears native Waybar, active Window Strip, Adaptive Bar & 70° FOV XR edge margins — zero ghost top offset) */}
      <div
        ref={layer1Ref}
        data-uprize-layer1="true"
        data-window-strip-visible={workspaceChrome.showWindowStrip ? 'true' : 'false'}
        onPointerDownCapture={handleLayer1DragStartCapture}
        className={`pointer-events-none absolute inset-x-0 z-[4] overflow-hidden ${workspaceChrome.layer1Class}`}
        style={{
          paddingLeft: 'var(--xr-safe-x, 0px)',
          paddingRight: 'var(--xr-safe-x, 0px)',
        }}
      >
        {/* 1B. Live Agents Working Universe (Workspace 2) */}
        {workspace === 2 && (
          <div className="pointer-events-auto absolute inset-0 z-[5]">
            <AgentWorkBeadspace
              org={hydraOrg}
              agentFilter={agentFilter}
              accentHex={effectiveAccentHex}
              contextEnvelope={contextEnvelope}
              onBack={() => selectWorkspace(1)}
              onAgentFilterChange={(ag) => setAgentFilter(ag)}
              onSummary={setWorkSummary}
              onAskAgent={(ag, prompt) => {
                void spawnOrUpdateDynamicUi(`Agent @${ag} workspace: ${prompt}`, { verb: 'research' })
              }}
              onSpawnAgentWindow={spawnAgentDynamicWindow}
              onOpenSalesCompel={() => openBasicWindow('salescompel')}
              onOpenPlatformCommand={openFairiesPlatformCommand}
              onLaunchNativeApp={(id, tier) => void handleLaunchNativeApp(id, tier)}
              onSwarmReceipt={(rcpt) => {
                refreshQuotaState()
                dispatchContextEvent({
                  type: 'step',
                  kind: 'swarm',
                  summary: `${rcpt.target} triage (${rcpt.results.length} items${rcpt.cf_colo ? ` · ${rcpt.cf_colo}` : ''})`,
                })
                pushDispatch('SWARM', `${rcpt.target} receipt ${rcpt.run_id}`)
              }}
            />
          </div>
        )}

        {/* 1B2. Workspace 3 inline Planet Earth OSINT banner when globe modal is minimized (hidden in Hydra Desk mode) */}
        {workspace === 3 && !earthExpanded && activeOsTier === 'fairies' && shellMode !== 'hydra' && (
          <div
            data-uprize-ws3-backdrop="true"
            className="pointer-events-auto absolute left-1/2 top-4 z-[12] flex -translate-x-1/2 items-center gap-3 rounded-full border border-amber-400/40 bg-[#06090F]/94 px-4 py-1.5 font-mono text-xs text-amber-100 shadow-2xl backdrop-blur-md"
          >
            <span>◎ Workspace 3 — Planet Earth 3D OSINT</span>
            <button
              type="button"
              onClick={() => setEarthExpanded(true)}
              className="rounded-full border border-amber-400/45 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/30"
            >
              Expand 3D Globe
            </button>
            <button
              type="button"
              onClick={() => selectWorkspace(1)}
              className="rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] text-slate-300 hover:bg-white/10"
            >
              WS1 Swarm
            </button>
          </div>
        )}

        {/* 1C. Desktop Interactive Surface */}
        {workspace !== 2 && (activeOsTier === 'hearth' || activeOsTier === 'aitheros') && shellMode !== 'zen' && !hasActiveWindow && !fieldOnly && !rolodexOpen && (
          <div className="pointer-events-auto absolute inset-0 z-[9]">
            <HearthWebEmbed
              tier={activeOsTier}
              appearance={appearance}
              org={hydraOrg}
              isEmbedded={isEmbedded}
              hidePrompt={embedHidePrompt}
              onOpenBasicWindow={(id, url) => openBasicWindow(id, url)}
              onOpenA2aStudio={(tab) => {
                setA2aLaunchCmd({ nonce: Date.now(), tab, org: hydraOrg })
                openBasicWindow('a2a_studio')
              }}
              onOpenOccupyHead={(tab) => {
                setOccupySaasLaunchCmd({ nonce: Date.now(), tab, org: hydraOrg })
                openBasicWindow('occupysaas')
              }}
              onOpenSwarms={() => selectWorkspace(2)}
              onRunAiPrompt={(prompt, verb) => void spawnOrUpdateDynamicUi(prompt, { verb: verb || 'create' })}
              onOpenOnboarding={() => openOnboarding('tour')}
              onSwitchTier={(t) => void handleSwitchStage(t)}
              onOpenCopilot={() => {
                setCopilotOpen(true)
                firePulse()
                pushDispatch('COPILOT', 'Opened awcopilot drawer')
              }}
              onLaunchAwcode={async (opts) => {
                if (isPlatformBridgeAvailable()) {
                  const res = await platformFetch<Record<string, unknown>>('/api/awcode/launch', {
                    method: 'POST',
                    body: { tier: activeOsTier, install: Boolean(opts?.install) },
                    timeoutMs: 12000,
                  })
                  if (res.ok) {
                    pushDispatch(
                      'IDE',
                      opts?.install
                        ? 'Triggered awcode install via local bridge'
                        : 'Focused / launched awcode native IDE',
                    )
                    return
                  }
                }
                openConnectWorkspace('aither_stack')
                pushDispatch('IDE', 'Opened Connect Workspace — awcode + awcopilot setup')
              }}
            />
          </div>
        )}
        {workspace !== 2 && shellMode === 'zen' && !hasActiveWindow && !fieldOnly && !rolodexOpen && (
          <div className="pointer-events-auto absolute inset-0 z-[9]">
            <HomeOsOpenAwSurface
              tier={activeOsTier}
              zenMode
              onExitZen={() => setShellMode(activeOsTier === 'uprizeos' ? 'hydra' : 'workspace')}
              onOpenFiles={() => openBasicWindow('files')}
              onOpenBrowser={(url) => openBasicWindow('browser', url)}
              onSwitchTier={(t) => void handleSwitchStage(t)}
            />
          </div>
        )}
        {/* 1B3. Workspace 4 Full-Platform NeuralNet Universe + AitherPulse (FAIRIES Tier Only) */}
        {workspace === 4 && activeOsTier === 'fairies' && shellMode !== 'zen' && !hasActiveWindow && !fieldOnly && !rolodexOpen && (
          <NeuralNetUniverseCanvas
            isEmbedded={isEmbedded}
            onBackToOrbital={() => selectWorkspace(1)}
            onTelemetrySummary={(summary) => {
              setPulseVital((prev) => ({
                ...prev,
                painLevel: summary.painLevel,
                activePain: summary.activePain,
                servicesTotal: summary.servicesTotal,
                live: summary.mode !== 'offline_fallback',
              }))
            }}
            onDeepLink={(surface: NeuralDeepLink['surface'], node: NeuralNode) => {
              pushDispatch('NEURALNET', `${node.label} → ${node.deep_link.label}`)
              if (surface === 'platform_silicon') {
                openFairiesPlatformCommand('silicon')
              } else if (surface === 'platform_research') {
                openFairiesPlatformCommand('research')
              } else if (surface === 'platform_software') {
                openFairiesPlatformCommand('software')
              } else if (surface === 'beadspace') {
                selectWorkspace(2)
              } else if (surface === 'earth') {
                selectWorkspace(3)
              } else if (surface === 'a2a_studio') {
                setA2aLaunchCmd({ nonce: Date.now(), tab: 'mcp', org: hydraOrg })
                openBasicWindow('a2a_studio')
              } else if (surface === 'terminal') {
                openBasicWindow('terminal')
              }
            }}
          />
        )}

        {workspace !== 2 && !(workspace === 4 && activeOsTier === 'fairies') && activeOsTier === 'fairies' && shellMode !== 'zen' && !hasActiveWindow && !fieldOnly && !rolodexOpen && !copilotOpen && !earthExpanded && (
          <div className={`pointer-events-none fixed right-5 z-[12] hidden lg:block ${isEmbedded ? 'bottom-[58px]' : 'bottom-[calc(var(--awnix-bottom-inset,60px)+56px)]'}`}>
            <ShadowBrokerEarthGlobe
              headlines={headlines}
              accentHex={effectiveAccentHex}
              expanded={false}
              onExpandedChange={setEarthExpanded}
              onOpenShadowBrokerWindow={() =>
                void spawnOrUpdateDynamicUi('Generate a live global news & signal tracker dashboard', { verb: 'news' })
              }
              onAskOsint={(pr) => void spawnOrUpdateDynamicUi(pr, { verb: 'news' })}
            />
          </div>
        )}
        {workspace !== 2 && !(workspace === 4 && activeOsTier === 'fairies') && (activeOsTier === 'fairies' || activeOsTier === 'uprizeos') && shellMode !== 'zen' && (
          <div
            className={`absolute inset-0 z-[8] transition-opacity duration-300 ${
              hasActiveWindow || fieldOnly || rolodexOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            {/* Compact Top Spatial Verb Ribbon when HydraDeskRail is docked on the left (keeps FULL Spatial UI accessible!) */}
            {showHydraRail && (
              <div
                data-spatial-verb-ribbon="true"
                style={{ left: `${orbitCx}%` }}
                className={`pointer-events-auto absolute z-20 hidden w-max max-w-[92vw] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-full border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[#06090F]/88 px-2 py-1 backdrop-blur-md [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden md:flex ${isEmbedded ? 'top-3' : 'top-12'}`}
              >
                {verbs.map((v) => {
                  const active = v.id === activeVerb.id
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => selectVerb(v.id)}
                      title={`${v.label} — ${v.sub} (Key ${v.keyHint})`}
                      className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] transition ${
                        active
                          ? 'bg-white/[0.12] font-semibold text-white'
                          : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                      }`}
                      style={active ? { boxShadow: `inset 0 -2px 0 ${v.accent}` } : undefined}
                    >
                      <span className="text-[11px]" style={{ color: active ? v.accent : undefined }}>
                        {v.icon}
                      </span>
                      <span>{v.label}</span>
                    </button>
                  )
                })}
              </div>
            )}

            {!showHydraRail && (
              <aside className="pointer-events-auto absolute left-3 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-0.5 rounded-2xl border border-white/[0.08] bg-[#06090F]/76 p-1.5 backdrop-blur-md md:flex">
                {verbs.map((v) => {
                  const active = v.id === activeVerb.id
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => selectVerb(v.id)}
                      title={`${v.label} — ${v.sub} (Key ${v.keyHint})`}
                      className={`group flex items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 text-left text-[11px] transition ${
                        active
                          ? 'bg-white/[0.11] font-semibold text-white'
                          : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                      }`}
                      style={active ? { boxShadow: `inset 2px 0 0 ${v.accent}` } : undefined}
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-xs" style={{ color: active ? v.accent : undefined }}>
                          {v.icon}
                        </span>
                        <span>{v.label}</span>
                      </span>
                      <span className="font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)] group-hover:text-[var(--dg-fg-dim,#94a3b8)]">
                        {v.keyHint}
                      </span>
                    </button>
                  )
                })}
              </aside>
            )}

            {/* ── DESKTOP FIRST-VISIT ORIENTATION / OCCUPYSAAS PILL (web demo only — never nag native desktop users to Download) ── */}
            {!isEmbedded && showWelcomePill && !onboardingOpen && !isNativeHost && shellMode !== 'hydra' && (
              <div className="pointer-events-auto absolute left-1/2 top-16 z-30 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-sky-400/35 bg-[#060B12]/92 px-3 py-1.5 font-mono text-[10px] backdrop-blur-md shadow-2xl md:flex">
                <Rocket className="h-3.5 w-3.5 text-sky-400" />
                <span className="text-slate-200">New to FAIRIES?</span>
                <button
                  type="button"
                  onClick={() => openOnboarding('tour')}
                  className="rounded-full bg-sky-500/20 px-2 py-0.5 font-semibold text-sky-200 hover:bg-sky-500/30"
                >
                  Orientation
                </button>
                <button
                  type="button"
                  onClick={() => openOnboarding('download')}
                  className="rounded-full bg-white/[0.08] px-2 py-0.5 text-slate-200 hover:bg-white/[0.15]"
                >
                  Download
                </button>
                {isPureBusinessUprize && (
                  <button
                    type="button"
                    onClick={() => openOnboarding('occupysaas')}
                    className="rounded-full bg-sky-500/20 px-2 py-0.5 text-sky-200 hover:bg-sky-500/30"
                  >
                    Hydra Connect
                  </button>
                )}
                <button
                  type="button"
                  onClick={dismissWelcomePill}
                  aria-label="Dismiss welcome banner"
                  className="ml-0.5 rounded-full p-0.5 text-slate-500 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            {/* ── MOBILE / NARROW EMBEDDED LAYOUT (< 768px) ── */}
            <div className={`pointer-events-auto flex h-full w-full flex-col gap-2.5 overflow-y-auto px-3 md:hidden ${activeOsTier === 'fairies' ? 'pt-16 pb-16' : isEmbedded ? 'pt-2.5 pb-4' : 'pt-2.5 pb-20'}`}>
              {/* Swipeable Activity Strip (scrollbar-free) */}
              <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                {verbs.map((v) => {
                  const active = v.id === activeVerb.id
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => selectVerb(v.id)}
                      className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition ${
                        active
                          ? 'bg-white/[0.14] font-semibold text-white'
                          : 'border-white/[0.10] bg-[#06090F]/75 text-slate-300'
                      }`}
                      style={active ? { borderColor: v.accent } : undefined}
                    >
                      <span style={{ color: v.accent }}>{v.icon}</span>
                      <span>{v.label}</span>
                    </button>
                  )
                })}
              </div>

              {/* Inline Normal-Flow Quick-Action Bar ABOVE 2-Col Grid when Embedded (0px overlap over Hydra cards) */}
              {isEmbedded && (
                <div
                  data-embedded-os-hub-inline="true"
                  className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.10] bg-[#07080B]/94 px-3 py-2"
                >
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-sky-300">
                    <span>{activeVerb.icon}</span>
                    <span>{activeVerb.label}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-300">{activeOsTier === 'fairies' ? 'FAIRIES' : isPureBusinessUprize ? 'UprizeOS' : 'AitherOS'}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeOsTier === 'fairies' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openFairiesPlatformCommand('software')}
                          className="rounded-lg border border-amber-400/45 bg-amber-500/18 px-2 py-1 text-[10.5px] font-semibold text-amber-200 hover:bg-amber-500/28"
                        >
                          ✦ Platform
                        </button>
                        <button
                          type="button"
                          data-fairies-connect-inline="true"
                          onClick={() => openConnectWorkspace('aither_stack')}
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/[0.14] bg-white/[0.06] px-2 py-1 text-[10.5px] font-medium text-slate-100 hover:border-[var(--dg-accent,#38bdf8)]/50 hover:bg-[var(--dg-accent,#38bdf8)]/14"
                        >
                          <Plug className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                          <span>+ Connect</span>
                        </button>
                        <button
                          type="button"
                          data-fairies-store-pill="true"
                          onClick={() => { setExtensionsTab('apps'); toggleExtensions(true) }}
                          className="rounded-lg border border-amber-400/35 bg-amber-500/12 px-2 py-1 text-[10.5px] font-semibold text-amber-200 hover:bg-amber-500/22"
                        >
                          ⊞ Store
                        </button>
                        <button
                          type="button"
                          onClick={() => setEarthExpanded(true)}
                          className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
                        >
                          ◎ Earth
                        </button>
                        <button
                          type="button"
                          onClick={() => selectWorkspace(2)}
                          className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:border-sky-400/50"
                        >
                          ⬡ Swarms
                        </button>
                        <button
                          type="button"
                          onClick={() => openBasicWindow('terminal')}
                          className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2 py-1 font-mono text-[10.5px] text-slate-200 hover:border-sky-400/50"
                        >
                          &gt;_ awsh
                        </button>
                      </>
                    ) : isPureBusinessUprize ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setHydraRailOpen((v) => !v)}
                          className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2 py-1 text-[10.5px] font-medium text-white hover:border-sky-400/50"
                        >
                          ☰ Apps
                        </button>
                        <button
                          type="button"
                          data-uprize-connect-inline="true"
                          onClick={() => openConnectWorkspace('aither_stack')}
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/[0.14] bg-white/[0.06] px-2 py-1 text-[10.5px] font-medium text-slate-100 hover:border-[var(--dg-accent,#38bdf8)]/50 hover:bg-[var(--dg-accent,#38bdf8)]/14"
                        >
                          <Plug className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                          <span>+ Connect</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setA2aLaunchCmd({ nonce: Date.now(), tab: 'hydra', org: hydraOrg }); openBasicWindow('a2a_studio') }}
                          className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
                        >
                          ✦ Brief
                        </button>
                        <button
                          type="button"
                          onClick={() => openBasicWindow('server_manager')}
                          className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
                        >
                          ▣ Server
                        </button>
                        <button
                          type="button"
                          onClick={() => selectWorkspace(2)}
                          className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:border-sky-400/50"
                        >
                          ⬡ Swarms
                        </button>
                        <button
                          type="button"
                          onClick={() => openBasicWindow('terminal')}
                          className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2 py-1 font-mono text-[10.5px] text-slate-200 hover:border-sky-400/50"
                        >
                          &gt;_ Shell
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openBasicWindow('terminal')}
                          className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 font-mono text-[10.5px] font-semibold text-sky-200 hover:bg-sky-500/25"
                        >
                          &gt;_ awsh
                        </button>
                        <button
                          type="button"
                          onClick={() => { setA2aLaunchCmd({ nonce: Date.now(), tab: 'mcp', org: hydraOrg }); openBasicWindow('a2a_studio') }}
                          className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:border-sky-400/50"
                        >
                          ◈ MCP
                        </button>
                        <button
                          type="button"
                          onClick={() => selectWorkspace(2)}
                          className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:border-sky-400/50"
                        >
                          ⬡ Swarms
                        </button>
                        <button
                          type="button"
                          onClick={() => openBasicWindow('files')}
                          className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2 py-1 text-[10.5px] font-medium text-slate-200 hover:border-sky-400/50"
                        >
                          ▤ Files
                        </button>
                        <button
                          type="button"
                          onClick={() => openBasicWindow('openaw')}
                          className="rounded-lg border border-amber-400/35 bg-amber-500/12 px-2 py-1 text-[10.5px] font-medium text-amber-200 hover:bg-amber-500/22"
                        >
                          ◎ OpenAW
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Mobile Full-Width Voice + Dynamic AI App Generator Capsule (hidden when embedded in openaw.org to avoid duplicate Ask bar) */}
              {!isEmbedded && (
              <div
                className="shrink-0 rounded-2xl border bg-[#06090F]/90 shadow-2xl backdrop-blur-md"
                style={{ borderColor: voiceListening ? '#38BDF8' : `${effectiveAccentHex}55` }}
              >
                <div className="flex items-center justify-between gap-1.5 border-b border-white/[0.07] px-2.5 py-1.5 font-mono text-[10px]">
                  <div className="flex items-center gap-0.5 rounded-full border border-white/[0.09] bg-black/55 p-0.5">
                    {(
                      [
                        { id: 'spatial', label: '✦ Spatial' },
                        { id: 'drive', label: '◎ Drive' },
                        { id: 'guide', label: '◎ Guide' },
                      ] as const
                    ).map((m) => {
                      const isAct = composerMode === m.id
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setComposerMode(m.id)}
                          className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium transition ${
                            isAct
                              ? 'border border-sky-400/50 bg-sky-500/20 text-sky-200'
                              : 'border border-transparent text-slate-400 hover:text-slate-100'
                          }`}
                        >
                          {m.id === 'drive' && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                awdiveStatus.online ? 'bg-sky-400 shadow-[0_0_6px_#38BDF8]' : 'bg-slate-600'
                              }`}
                            />
                          )}
                          <span>{m.label}</span>
                        </button>
                      )
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={handleAwdiveVoice}
                    title={composerMode === 'spatial' || !awdiveStatus.online ? 'Voice command (Alt+V)' : 'Drive Voice barge-in (Ctrl+Alt+Space)'}
                    className={`flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                      awdiveStatus.listening || voiceListening
                        ? 'border-sky-400 bg-sky-500/25 text-sky-100 animate-pulse'
                        : 'border-white/[0.14] bg-white/[0.05] text-slate-200'
                    }`}
                  >
                    <Mic className="h-3 w-3" />
                    <span>{awdiveStatus.listening || voiceListening ? 'Listening' : 'Voice'}</span>
                  </button>
                </div>
                {(driveBusy || driveWhisperText) && (
                  <div className="flex items-center justify-between gap-2 border-b border-sky-400/20 bg-sky-500/[0.08] px-3 py-1 font-mono text-[10px] text-sky-200">
                    <span className="truncate">{driveWhisperText}</span>
                    <button
                      type="button"
                      onClick={handleAwdiveStop}
                      className="shrink-0 rounded-full border border-sky-400/40 bg-black/50 px-2 py-0.5 text-[9px] font-semibold text-sky-200 hover:border-rose-400/60 hover:text-rose-200"
                    >
                      Stop
                    </button>
                  </div>
                )}
                <form onSubmit={handlePromptSubmit} className="flex items-center gap-1.5 p-2">
                  <input
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    placeholder={composerPlaceholder}
                    className="flex-1 rounded-xl border border-white/[0.10] bg-black/50 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400/50 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={generatingUi}
                    className="flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-950 disabled:opacity-50"
                    style={{ backgroundColor: effectiveAccentHex }}
                  >
                    <span>
                      {generatingUi ? '...' : composerMode === 'drive' ? 'Drive' : composerMode === 'guide' ? 'Guide' : 'Go'}
                    </span>
                    <CornerDownLeft className="h-3 w-3" />
                  </button>
                </form>
              </div>

              )}

              {/* Mobile Quick Orientation / Download / OccupySaaS Action Strip (hidden when embedded) */}
              {!isEmbedded && (
              <div className="grid shrink-0 grid-cols-3 gap-1.5 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => openOnboarding('tour')}
                  className="flex items-center justify-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/12 px-2 py-2 font-semibold text-sky-200"
                >
                  <Rocket className="h-3 w-3" />
                  <span>Tour</span>
                </button>
                <button
                  type="button"
                  onClick={() => openOnboarding('download')}
                  className="flex items-center justify-center gap-1 rounded-xl border border-white/[0.12] bg-[#070C15]/85 px-2 py-2 text-slate-200"
                >
                  <Download className="h-3 w-3 text-sky-400" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => openOnboarding('occupysaas')}
                  className="flex items-center justify-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/12 px-2 py-2 font-semibold text-sky-200"
                >
                  <Users className="h-3 w-3" />
                  <span>OccupySaaS</span>
                </button>
              </div>
              )}

              {/* Mobile 2-Column Interactive Activity & Dynamic App Cards (shows all 10 Hydra apps on UprizeOS) */}
              <div className="grid grid-cols-2 gap-2">
                {orbitNodes.slice(0, isPureBusinessUprize ? 10 : 6).map((node) => {
                  const isApp = node.kind === 'app' || node.kind === 'url'
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => triggerNode(node)}
                      className="flex flex-col justify-between rounded-2xl border border-white/[0.11] bg-[#0c0e13]/92 p-3 text-left active:scale-[0.98]"
                      style={{
                        borderColor: isApp ? 'rgba(250, 204, 21, 0.35)' : `${effectiveVerbAccent}44`,
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm" style={{ color: isApp ? '#FACC15' : effectiveVerbAccent }}>
                          {node.icon}
                        </span>
                        <span className="truncate text-xs font-semibold text-white">{node.label}</span>
                      </div>
                      <div className="mt-1 line-clamp-2 font-mono text-[10px] text-slate-400">
                        {node.hint}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {(
              <svg
                className="pointer-events-none absolute inset-0 hidden h-full w-full md:block"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                <ellipse cx={orbitCx} cy="50" rx={orbitRx * 0.68} ry={orbitRy * 0.68} fill="none" stroke={effectiveAccentHex} strokeOpacity="0.18" strokeWidth="0.14" />
                <ellipse cx={orbitCx} cy="50" rx={orbitRx} ry={orbitRy} fill="none" stroke={effectiveVerbAccent} strokeOpacity="0.15" strokeWidth="0.12" strokeDasharray="0.7 0.7" />
                {orbitCoords.map((pt, i) => (
                  <line
                    key={orbitNodes[i]?.id || i}
                    x1={orbitCx}
                    y1="50"
                    x2={pt.x}
                    y2={pt.y}
                    stroke={orbitNodes[i]?.kind === 'app' || orbitNodes[i]?.kind === 'url' ? '#FACC15' : effectiveVerbAccent}
                    strokeOpacity={i === focusIdx ? '0.45' : '0.16'}
                    strokeWidth={i === focusIdx ? '0.22' : '0.11'}
                  />
                ))}
              </svg>
            )}

            {/* Right Side: Context-Adaptive Business Pulse on UprizeOS; Interactive 3D Planet Earth Globe on AitherOS Hybrid */}
            {!copilotOpen && isPureBusinessUprize && (() => {
              const ctxCards: Record<string, { kicker: string; badge: string; statA: [string, string, () => void]; statB: [string, string, () => void]; primaryTitle: string; primarySub: string; onPrimary: () => void; footLabel: string; footTag: string; onFoot: () => void }> = {
                revenue: {
                  kicker: '◈ REVENUE CONTEXT',
                  badge: 'CRM · AI',
                  statA: ['CRM', 'SalesCompel', () => openBasicWindow('salescompel')],
                  statB: ['eSign', 'SignXLine', () => { setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'signxline', org: hydraOrg }); openBasicWindow('occupysaas') }],
                  primaryTitle: 'Greetwell Support',
                  primarySub: '$0 Local AI Tier-1 inbox',
                  onPrimary: () => { setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'greetwell', org: hydraOrg }); openBasicWindow('occupysaas') },
                  footLabel: '✦ ARR Forecast & Triage',
                  footTag: 'OPEN',
                  onFoot: () => void spawnOrUpdateDynamicUi('Build a quarterly ARR forecast and weighted deal pipeline table', { verb: 'revenue' }),
                },
                operations: {
                  kicker: '▣ OPS & IT CONTEXT',
                  badge: 'ITSM · SLO',
                  statA: ['Service Desk', 'Servidora', () => { setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'servidora', org: hydraOrg }); openBasicWindow('occupysaas') }],
                  statB: ['Sprints', 'Gidora', () => { setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'gidora', org: hydraOrg }); openBasicWindow('occupysaas') }],
                  primaryTitle: 'DataWell Telemetry',
                  primarySub: 'SLOs, alerts & Chronicle',
                  onPrimary: () => { setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'datawell', org: hydraOrg }); openBasicWindow('occupysaas') },
                  footLabel: '▤ Sophidora Runbooks',
                  footTag: 'WIKI',
                  onFoot: () => { setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'sophidora', org: hydraOrg }); openBasicWindow('occupysaas') },
                },
                people: {
                  kicker: '◉ PEOPLE & SSO',
                  badge: 'HR · SCIM',
                  statA: ['HR & PTO', 'SereneHR', () => { setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'serenehr', org: hydraOrg }); openBasicWindow('occupysaas') }],
                  statB: ['Identity', 'ZeroAuthy', () => openBasicWindow('zeroauthy')],
                  primaryTitle: 'Whisperwell Chat',
                  primarySub: 'Team & agent Relay streams',
                  onPrimary: () => { setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'whisperwell', org: hydraOrg }); openBasicWindow('occupysaas') },
                  footLabel: '✦ Hire-to-Onboard Flow',
                  footTag: 'T2',
                  onFoot: () => { setA2aLaunchCmd({ nonce: Date.now(), tab: 'hydra', org: hydraOrg }); openBasicWindow('a2a_studio') },
                },
                security: {
                  kicker: '◆ SECURITY & GOV',
                  badge: 'PLANE 2',
                  statA: ['Roles', '4 Sovereign', () => { setServerLaunchCmd({ nonce: Date.now(), tab: 'roles' }); openBasicWindow('server_manager') }],
                  statB: ['Patching', 'awpatch', () => { setServerLaunchCmd({ nonce: Date.now(), tab: 'patches' }); openBasicWindow('server_manager') }],
                  primaryTitle: 'Server & Role Posture',
                  primarySub: 'AI Gov · Net · Store · Secrets',
                  onPrimary: () => { setServerLaunchCmd({ nonce: Date.now(), tab: 'roles' }); openBasicWindow('server_manager') },
                  footLabel: '◫ SOC 2 / awseal Audit',
                  footTag: 'VERIFY',
                  onFoot: () => void spawnOrUpdateDynamicUi('Generate a live SOC 2 compliance matrix from UprizeOS sovereign roles', { verb: 'security' }),
                },
                deploy: {
                  kicker: '▣ SERVER DEPLOY',
                  badge: 'BOOTC',
                  statA: ['Blueprints', '1-Click', () => { setServerLaunchCmd({ nonce: Date.now(), tab: 'blueprints' }); openBasicWindow('server_manager') }],
                  statB: ['Ingress', 'Caddy TLS', () => { setServerLaunchCmd({ nonce: Date.now(), tab: 'ingress' }); openBasicWindow('server_manager') }],
                  primaryTitle: 'Server Manager',
                  primarySub: '9 Roles · 11 Solutions · GPO',
                  onPrimary: () => { setServerLaunchCmd({ nonce: Date.now(), tab: 'roles' }); openBasicWindow('server_manager') },
                  footLabel: '▣ awpatch Fleet Updates',
                  footTag: 'LIVE',
                  onFoot: () => { setServerLaunchCmd({ nonce: Date.now(), tab: 'patches' }); openBasicWindow('server_manager') },
                },
              }
              const ctx = ctxCards[activeVerb.id] || {
                kicker: '▲ HYDRA OPS PULSE',
                badge: '$0 AI',
                statA: ['Hydra Suite', '10 Heads', () => { setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'suite', org: hydraOrg }); openBasicWindow('occupysaas') }],
                statB: ['Sovereign', '4 Roles', () => { setServerLaunchCmd({ nonce: Date.now(), tab: 'roles' }); openBasicWindow('server_manager') }],
                primaryTitle: 'Morning Brief',
                primarySub: `${hydraBriefCounts.t1} T1 · ${hydraBriefCounts.t2} T2 pending`,
                onPrimary: () => { setA2aLaunchCmd({ nonce: Date.now(), tab: 'hydra', org: hydraOrg }); openBasicWindow('a2a_studio') },
                footLabel: '▣ Server & awpatch',
                footTag: 'LIVE',
                onFoot: () => { setServerLaunchCmd({ nonce: Date.now(), tab: 'patches' }); openBasicWindow('server_manager') },
              }
              return (
                <div
                  data-hydra-ops-pulse="true"
                  className="pointer-events-auto absolute right-12 top-1/2 z-20 hidden w-[216px] -translate-y-1/2 flex-col gap-2.5 rounded-[var(--dg-radius-lg,16px)] border border-sky-400/25 bg-[#06090F]/92 p-3.5 font-sans shadow-[0_14px_38px_rgba(0,0,0,0.55)] backdrop-blur-md lg:flex"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-sky-300">
                      {ctx.kicker}
                    </span>
                    <span className="rounded-full border border-sky-400/35 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-sky-200">
                      {ctx.badge}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-left">
                    <button
                      type="button"
                      onClick={ctx.statA[2]}
                      className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-2 transition hover:border-sky-400/40 hover:bg-sky-500/10"
                    >
                      <div className="font-mono text-[9px] uppercase text-slate-400">{ctx.statA[0]}</div>
                      <div className="mt-0.5 truncate text-xs font-bold text-white">{ctx.statA[1]}</div>
                    </button>
                    <button
                      type="button"
                      onClick={ctx.statB[2]}
                      className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-2 transition hover:border-sky-400/40 hover:bg-sky-500/10"
                    >
                      <div className="font-mono text-[9px] uppercase text-slate-400">{ctx.statB[0]}</div>
                      <div className="mt-0.5 truncate text-xs font-bold text-white">{ctx.statB[1]}</div>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={ctx.onPrimary}
                    className="flex items-center justify-between rounded-xl border border-sky-400/35 bg-sky-500/14 px-2.5 py-2 text-left transition hover:bg-sky-500/24"
                  >
                    <div>
                      <div className="text-[11px] font-semibold text-sky-100">{ctx.primaryTitle}</div>
                      <div className="font-mono text-[9.5px] text-slate-400">{ctx.primarySub}</div>
                    </div>
                    <span className="font-mono text-xs text-sky-300">→</span>
                  </button>
                  <button
                    type="button"
                    onClick={ctx.onFoot}
                    className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.02] px-2.5 py-1.5 text-left text-[11px] text-slate-300 transition hover:border-sky-400/35 hover:text-white"
                  >
                    <span className="truncate">{ctx.footLabel}</span>
                    <span className="font-mono text-[10px] text-sky-300">{ctx.footTag}</span>
                  </button>
                </div>
              )
            })()}

            {orbitNodes.map((node, i) => {
                const pt = orbitCoords[i]
                if (!pt) return null
                const isBranch = Boolean(node.children && node.children.length > 0)
                const isApp = node.kind === 'app' || node.kind === 'url'
                const isWorld = node.source === 'world'
                const focused = i === focusIdx
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => triggerNode(node)}
                    onMouseEnter={() => setFocusIdx(i)}
                    style={{
                      left: `${pt.x}%`,
                      top: `${pt.y}%`,
                      borderColor: focused
                        ? isApp ? '#FACC15' : effectiveVerbAccent
                        : isApp
                          ? 'rgba(250, 204, 21, 0.36)'
                          : isWorld
                            ? 'rgba(249, 115, 22, 0.40)'
                            : 'rgba(255, 255, 255, 0.12)',
                    }}
                    data-orbit-node="true"
                    className={`pointer-events-auto absolute hidden ${
                      orbitNodes.length >= 9
                        ? 'max-w-[154px] px-2 py-1.5'
                        : orbitNodes.length >= 7
                          ? 'max-w-[164px] px-2.5 py-1.5'
                          : 'max-w-[178px] px-2.5 py-1.5'
                    } -translate-x-1/2 -translate-y-1/2 rounded-2xl border text-left transition-[transform,background-color,border-color,box-shadow] duration-150 hover:z-30 hover:bg-[#0D131F]/92 md:block ${
                      focused ? 'z-20 scale-[1.05] bg-[#06090F]/86 shadow-xl backdrop-blur-md' : 'z-10 bg-[#0c0e13]/92'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs" style={{ color: isApp ? '#FACC15' : isWorld ? '#F97316' : effectiveVerbAccent }}>
                        {node.icon}
                      </span>
                      <span className="truncate text-xs font-medium text-white">{node.label}</span>
                      <span className="ml-auto font-mono text-[9px] text-slate-500">
                        {isBranch ? '›' : isApp ? '◫' : `F${i + 1}`}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[10px] text-slate-400">{node.hint}</div>
                  </button>
                )
              })}

            {/* Center Capsule: When embedded inside openaw.org, show compact non-clipping OS Action Hub (avoiding duplicate Ask input); standalone renders full Voice + Dynamic AI App Composer */}
            {isEmbedded ? (
              <div
                data-embedded-os-hub="true"
                className="pointer-events-auto absolute top-1/2 z-20 hidden w-[min(360px,84vw)] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2 rounded-2xl border border-white/[0.10] bg-[#07080B]/92 p-3 text-center shadow-2xl backdrop-blur-md md:flex"
                style={{ left: `${orbitCx}%` }}
              >
                <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-sky-300">
                  <span>{activeVerb.icon}</span>
                  <span>{activeVerb.label}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-300">{activeOsTier === 'fairies' ? 'FAIRIES' : isPureBusinessUprize ? 'UprizeOS' : 'AitherOS'}</span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {activeOsTier === 'fairies' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openFairiesPlatformCommand('software')}
                        className="rounded-lg border border-amber-400/45 bg-amber-500/18 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/28"
                      >
                        ✦ Platform
                      </button>
                      <button
                        type="button"
                        data-fairies-connect-hub="true"
                        onClick={() => openConnectWorkspace('aither_stack')}
                        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/[0.14] bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-100 hover:border-[var(--dg-accent,#38bdf8)]/50 hover:bg-[var(--dg-accent,#38bdf8)]/14"
                      >
                        <Plug className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                        <span>+ Connect</span>
                      </button>
                      <button
                        type="button"
                        data-fairies-store-pill="true"
                        onClick={() => { setExtensionsTab('apps'); toggleExtensions(true) }}
                        className="rounded-lg border border-amber-400/35 bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/22"
                      >
                        ⊞ Store
                      </button>
                      <button
                        type="button"
                        onClick={() => setEarthExpanded(true)}
                        className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
                      >
                        ◎ Planet Earth
                      </button>
                      <button
                        type="button"
                        onClick={() => selectWorkspace(2)}
                        className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/50"
                      >
                        ⬡ Swarms
                      </button>
                      <button
                        type="button"
                        onClick={() => { setA2aLaunchCmd({ nonce: Date.now(), tab: 'mcp', org: hydraOrg }); openBasicWindow('a2a_studio') }}
                        className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/50"
                      >
                        ◈ MCP-to-UI
                      </button>
                      <button
                        type="button"
                        onClick={() => openBasicWindow('terminal')}
                        className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:border-sky-400/50"
                      >
                        &gt;_ awsh
                      </button>
                    </>
                  ) : isPureBusinessUprize ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setHydraRailOpen((v) => !v)}
                        className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white hover:border-sky-400/50"
                      >
                        ☰ Apps
                      </button>
                      <button
                        type="button"
                        data-uprize-store-pill="true"
                        onClick={() => { setExtensionsTab('apps'); toggleExtensions(true) }}
                        className="rounded-lg border border-amber-400/35 bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/22"
                      >
                        ⊞ Store
                      </button>
                      <button
                        type="button"
                        data-uprize-connect-hub="true"
                        onClick={() => openConnectWorkspace('aither_stack')}
                        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/[0.14] bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-100 hover:border-[var(--dg-accent,#38bdf8)]/50 hover:bg-[var(--dg-accent,#38bdf8)]/14"
                      >
                        <Plug className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                        <span>+ Connect</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setA2aLaunchCmd({ nonce: Date.now(), tab: 'hydra', org: hydraOrg }); openBasicWindow('a2a_studio') }}
                        className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
                      >
                        ✦ Brief
                      </button>
                      <button
                        type="button"
                        onClick={() => openBasicWindow('server_manager')}
                        className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
                      >
                        ▣ Server
                      </button>
                      <button
                        type="button"
                        onClick={() => selectWorkspace(2)}
                        className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/50"
                      >
                        ⬡ Swarms
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openBasicWindow('terminal')}
                        className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
                      >
                        &gt;_ awsh
                      </button>
                      <button
                        type="button"
                        onClick={() => { setA2aLaunchCmd({ nonce: Date.now(), tab: 'mcp', org: hydraOrg }); openBasicWindow('a2a_studio') }}
                        className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/50"
                      >
                        ◈ Agents &amp; MCP
                      </button>
                      <button
                        type="button"
                        onClick={() => selectWorkspace(2)}
                        className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/50"
                      >
                        ⬡ Swarms
                      </button>
                      <button
                        type="button"
                        onClick={() => openBasicWindow('files')}
                        className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/50"
                      >
                        ▤ Files
                      </button>
                      <button
                        type="button"
                        onClick={() => openBasicWindow('openaw')}
                        className="rounded-lg border border-amber-400/35 bg-amber-500/12 px-2.5 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/22"
                      >
                        ◎ OpenAW
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
            <div
              className={`pointer-events-auto absolute top-1/2 z-20 hidden ${
                isPureBusinessUprize ? 'w-[min(460px,46vw)]' : 'w-[min(450px,36vw)]'
              } -translate-x-1/2 -translate-y-1/2 md:block`}
              style={{ left: `${orbitCx}%` }}
            >
              {/* Calm live Drive / Guide status whisper (hidden when idle) */}
              {(driveBusy || driveWhisperText) && (
                <div
                  data-uprize-drive-whisper="true"
                  role="status"
                  aria-live="polite"
                  className="mb-2 flex items-center justify-between gap-2 rounded-full border border-sky-400/35 bg-[#060B0E]/94 px-3 py-1 font-mono text-[11px] text-sky-200 shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-md"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-sky-400 shadow-[0_0_8px_#38BDF8] animate-pulse" />
                    <span className="truncate">{driveWhisperText}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAwdiveStop}
                    title="Stop Drive immediately (Esc×2)"
                    className="shrink-0 rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-100 transition hover:border-rose-400/60 hover:bg-rose-500/20 hover:text-rose-100"
                  >
                    Stop
                  </button>
                </div>
              )}

              <div
                className="rounded-2xl border bg-[#06090F]/90 shadow-2xl backdrop-blur-md"
                style={{
                  borderColor:
                    voiceListening || awdiveStatus.listening || driveBusy
                      ? '#38BDF8'
                      : `${effectiveAccentHex}55`,
                }}
              >
                <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-3 py-1.5 font-mono text-[10px]">
                  <div className="flex min-w-0 items-center gap-1.5 truncate">
                    {walked.depth > 0 && (
                      <button
                        type="button"
                        onClick={popRing}
                        className="flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300"
                      >
                        <ArrowLeft className="h-2.5 w-2.5" />
                        <span>⌫</span>
                      </button>
                    )}
                    {generatingUi ? (
                      <Loader2 className="h-3 w-3 shrink-0 animate-spin text-sky-400" />
                    ) : (
                      <Sparkles className="h-3 w-3 shrink-0" style={{ color: effectiveAccentHex }} />
                    )}
                    <span className="truncate font-semibold text-white">
                      {walked.breadcrumb.map((b) => b.label.toUpperCase()).join(' › ')}
                    </span>
                  </div>

                  {/* Inline Spatial / Drive / Guide Mode Pill */}
                  <div
                    role="tablist"
                    aria-label="Prompt mode"
                    data-uprize-composer-modes="true"
                    className="flex shrink-0 items-center gap-0.5 rounded-full border border-white/[0.09] bg-black/55 p-0.5"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={composerMode === 'spatial'}
                      onClick={() => setComposerMode('spatial')}
                      title="Spatial — generate Dynamic AI Windows or run UprizeOS commands"
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition ${
                        composerMode === 'spatial'
                          ? 'border border-sky-400/50 bg-sky-500/20 text-sky-200 shadow-[0_0_10px_rgba(56,189,248,0.22)]'
                          : 'border border-transparent text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      ✦ Spatial
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={composerMode === 'drive'}
                      onClick={() => setComposerMode('drive')}
                      title="Drive — let Aither handle tasks on your screen hands-free (Ctrl+Space)"
                      className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium transition ${
                        composerMode === 'drive'
                          ? 'border border-sky-400/50 bg-sky-500/20 text-sky-200 shadow-[0_0_10px_rgba(56,189,248,0.22)]'
                          : 'border border-transparent text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          awdiveStatus.online
                            ? 'bg-sky-400 shadow-[0_0_6px_#38BDF8]'
                            : 'bg-slate-600'
                        }`}
                      />
                      <span>◎ Drive</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={composerMode === 'guide'}
                      onClick={() => setComposerMode('guide')}
                      title="Guide — highlight and walk you through steps without moving your mouse (Ctrl+Shift+Space)"
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition ${
                        composerMode === 'guide'
                          ? 'border border-sky-400/50 bg-sky-500/20 text-sky-200 shadow-[0_0_10px_rgba(56,189,248,0.22)]'
                          : 'border border-transparent text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      ◎ Guide
                    </button>
                  </div>
                </div>

                {(voiceTranscript || dispatches.length > 0) && (
                  <div className="flex items-center justify-between gap-2 border-b border-white/[0.05] px-3 py-1 font-mono text-[10px] text-slate-300">
                    <span className="truncate">
                      {voiceTranscript ? (
                        <>
                          <span className="text-sky-300">[VOICE]</span> {voiceTranscript}
                        </>
                      ) : (
                        <>
                          <span style={{ color: effectiveAccentHex }}>[{dispatches[0].scope}]</span>{' '}
                          {dispatches[0].text}
                        </>
                      )}
                    </span>
                    {!voiceTranscript && dispatches[0] && (
                      <span className="shrink-0 text-slate-500">{dispatches[0].at}</span>
                    )}
                  </div>
                )}

                <form onSubmit={handlePromptSubmit} className="flex items-center gap-1.5 p-2">
                  <input
                    ref={promptRef}
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    placeholder={composerPlaceholder}
                    className="flex-1 rounded-xl border border-white/[0.08] bg-black/45 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-400/45 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAwdiveVoice}
                    title={composerMode === 'spatial' || !awdiveStatus.online ? 'Voice command (Alt+V)' : 'Drive Voice barge-in (Ctrl+Alt+Space)'}
                    aria-label="Voice Command"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition ${
                      awdiveStatus.listening || voiceListening
                        ? 'border-sky-400 bg-sky-500/25 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.45)] animate-pulse'
                        : 'border-white/[0.12] bg-black/50 text-slate-300 hover:border-sky-400/50 hover:text-sky-200'
                    }`}
                  >
                    <Mic className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="submit"
                    disabled={generatingUi}
                    className="flex shrink-0 items-center gap-1 rounded-[var(--dg-radius-sm,8px)] px-3 py-1.5 text-xs font-semibold text-slate-950 transition-[opacity,transform,box-shadow] duration-[140ms] hover:opacity-95 hover:shadow-[0_6px_18px_rgba(56,189,248,0.26)] active:scale-[0.98] disabled:opacity-50"
                    style={{ backgroundColor: effectiveAccentHex }}
                  >
                    <span>
                      {generatingUi ? '...' : composerMode === 'drive' ? 'Drive' : composerMode === 'guide' ? 'Guide' : 'Go'}
                    </span>
                    <CornerDownLeft className="h-3 w-3" />
                  </button>
                </form>
              </div>
            </div>
            )}
          </div>
        )}

        {/* 1D. Pure Native UprizeOS Basic Windows (Browser, Terminal, Files, Settings) — strictly isolated per OS tier */}
        <UprizeBasicWindowHost
          windows={tierBasicWindows}
          focusedId={focusedBasicWindow?.id ?? null}
          swept={staged}
          accentHex={effectiveAccentHex}
          activeTier={activeOsTier}
          shellMode={shellMode}
          density={density}
          sceneId={sceneId}
          ttsEnabled={ttsEnabled}
          onFocus={(id) => {
            const z = ++nextZRef.current
            setBasicWindows((p) => p.map((w) => (w.id === id && (w.ownerTier ?? 'uprizeos') === activeOsTier ? { ...w, z, minimized: false } : w)))
            setActiveWinRef({ kind: 'os', id })
            dispatchContextEvent({
              type: 'window_focus',
              window: { id, title: BASIC_TITLES[id], app_id: id, backend: 'basic' },
            })
          }}
          onMove={(id, x, y) => {
            setBasicWindows((p) =>
              p.map((w) =>
                w.id === id && (w.ownerTier ?? 'uprizeos') === activeOsTier
                  ? clampExistingWindowRect({ ...w, x, y }, isEmbedded, windowRectOpts)
                  : w,
              ),
            )
          }}
          onResize={(id, width, height) => {
            setBasicWindows((p) =>
              p.map((w) => {
                if (w.id !== id || (w.ownerTier ?? 'uprizeos') !== activeOsTier) return w
                const clamped = clampWindowResizeRect({ x: w.x, y: w.y, w: width, h: height }, isEmbedded, windowRectOpts)
                return { ...w, ...clamped }
              }),
            )
          }}
          onToggleMaximize={(id) => {
            setBasicWindows((p) =>
              p.map((w) => {
                if (w.id !== id || (w.ownerTier ?? 'uprizeos') !== activeOsTier) return w
                const nextMax = !w.maximized
                return nextMax ? { ...w, maximized: true } : { ...w, ...computeRestoredFloatingRect(w, isEmbedded, windowRectOpts), maximized: false }
              }),
            )
          }}
          onMinimize={(id) => {
            const nextBasic = basicWindows.map((w) => (w.id === id && (w.ownerTier ?? 'uprizeos') === activeOsTier ? { ...w, minimized: true } : w))
            setBasicWindows(nextBasic)
            syncRemainingTopWindowContext(nextBasic, aiWindows, childHydraWindows)
          }}
          onClose={(id) => {
            const nextBasic = basicWindows.filter((w) => !(w.id === id && (w.ownerTier ?? 'uprizeos') === activeOsTier))
            setBasicWindows(nextBasic)
            syncRemainingTopWindowContext(nextBasic, aiWindows, childHydraWindows)
          }}
          onCustomize={(id, p) => void customizeBasicWindow(id, p)}
          onUndoCustom={undoBasicCustom}
          onToggleNative={(id) => {
            setBasicWindows((p) => p.map((w) => (w.id === id ? { ...w, showNative: !w.showNative } : w)))
          }}
          onRunCommand={(cmd) => executeUtterance(cmd, 'keyboard')}
          onGenerateFromText={(prompt) => void spawnOrUpdateDynamicUi(prompt, { verb: 'create' })}
          onChangeShellMode={setShellMode}
          onChangeDensity={(d) => { setDensity(d); firePulse() }}
          onChangeScene={(s) => { setSceneId(s); firePulse() }}
          onToggleTts={() => setTtsEnabled((v) => !v)}
          serverLaunchCommand={serverLaunchCmd}
          a2aLaunchCommand={a2aLaunchCmd}
          occupySaasLaunchCommand={occupySaasLaunchCmd}
          platformCommandInitialTab={platformCommandTab}
          onPlatformCommandTabChange={setPlatformCommandTab}
          onSpawnPlatformChildWindow={spawnPlatformChildWindow}
          workspaceSlug={hydraOrg}
          connectWorkspaceInitialTab={connectWorkspaceTab}
          onConnectWorkspaceTabChange={setConnectWorkspaceTab}
          onOpenMcpStudio={() => {
            setA2aLaunchCmd({ nonce: Date.now(), tab: 'mcp', org: hydraOrg })
            openBasicWindow('a2a_studio')
          }}
          onOpenEditions={(tier) => openEditionsModal(tier)}
          onLaunchNativeApp={(id, tier) => void handleLaunchNativeApp(id, tier)}
          onAskAgent={(ag, pr) => void summonAgentUiDirectly(ag, pr)}
          onOpenServerOobe={() => setServerOobeOpen(true)}
          onOpenBasicWindow={(id, url) => openBasicWindow(id, url)}
          onSpawnChildWindow={spawnChildWindow}
          onSpawnAgentWindow={spawnAgentDynamicWindow}
          onSummonAgentUi={(agentId, prompt) => void summonAgentUiDirectly(agentId, prompt)}
          onOpenMcpTool={openMcpToolInStudio}
        />

        {/* 1D2. Spawned Sibling Hydra OS Child Windows */}
        {visibleChildHydraWindows.length > 0 && (
          <div
            aria-hidden={staged}
            style={{ transitionTimingFunction: 'var(--dg-ease-fluid, cubic-bezier(0.22, 1, 0.36, 1))' }}
            className={`pointer-events-none absolute inset-0 z-[23] transition-[opacity,transform] duration-[240ms] ${
              staged ? 'opacity-0 scale-[0.94] -translate-x-8 [&_*]:!pointer-events-none' : 'opacity-100'
            }`}
          >
            {visibleChildHydraWindows.map((hw) => (
              <div key={hw.key} data-hydra-win-key={hw.key} className="contents">
              <BasicWindowFrame
                win={{
                  id: 'occupysaas',
                  title: hw.title,
                  minimized: hw.minimized,
                  maximized: hw.maximized,
                  x: hw.x,
                  y: hw.y,
                  w: hw.w,
                  h: hw.h,
                  z: hw.z,
                }}
                focused={focusedChildHydraWindow?.key === hw.key}
                accentHex={effectiveAccentHex}
                onFocus={() => {
                  const z = ++nextZRef.current
                  setChildHydraWindows((p) => p.map((w) => (w.key === hw.key ? { ...w, z, minimized: false } : w)))
                  setActiveWinRef({ kind: 'hydra', id: hw.key })
                }}
                onMove={(x, y) =>
                  setChildHydraWindows((p) =>
                    p.map((w) =>
                      w.key === hw.key ? clampExistingWindowRect({ ...w, x, y }, isEmbedded, windowRectOpts) : w,
                    ),
                  )
                }
                onResize={(w, h) =>
                  setChildHydraWindows((p) =>
                    p.map((item) => {
                      if (item.key !== hw.key) return item
                      const clamped = clampWindowResizeRect({ x: item.x, y: item.y, w, h }, isEmbedded, windowRectOpts)
                      return { ...item, ...clamped }
                    }),
                  )
                }
                onToggleMaximize={() =>
                  setChildHydraWindows((p) =>
                    p.map((w) => {
                      if (w.key !== hw.key) return w
                      const nextMax = !w.maximized
                      return nextMax ? { ...w, maximized: true } : { ...w, ...computeRestoredFloatingRect(w, isEmbedded, windowRectOpts), maximized: false }
                    }),
                  )
                }
                onMinimize={() => {
                  const nextHydra = childHydraWindows.map((w) => (w.key === hw.key ? { ...w, minimized: true } : w))
                  setChildHydraWindows(nextHydra)
                  syncRemainingTopWindowContext(basicWindows, aiWindows, nextHydra)
                }}
                onClose={() => closeWindowById(`hydra:${hw.key}`, 'os')}
                onCustomize={() => {}}
                onUndoCustom={() => {}}
                onToggleNative={() => {}}
              >
                <OccupySaasSuiteWindow
                  accentHex={effectiveAccentHex}
                  initialTab={hw.hydraTab}
                  launchCommand={{ nonce: hw.z, tab: hw.hydraTab, org: hydraOrg }}
                  embedded
                  onOpenWindow={(target) => openBasicWindow(target)}
                  onSpawnChildWindow={spawnChildWindow}
                  onGenerateFromText={(prompt) => void spawnOrUpdateDynamicUi(prompt, { verb: 'create' })}
                  onSummonAgentUi={(agentId, prompt) => void summonAgentUiDirectly(agentId, prompt)}
                  onOpenMcpTool={openMcpToolInStudio}
                />
              </BasicWindowFrame>
              </div>
            ))}
          </div>
        )}

        {/* 1E. Dynamically AI-Generated Floating OS Windows (A2UI v0.9 + MCP-to-UI) — strictly isolated per OS tier */}
        {tierAiWindows.length > 0 && (
        <DynamicAiWindowHost
          windows={tierAiWindows}
          focusedId={focusedAiWindow?.id ?? null}
          swept={staged}
          onFocus={(id) => {
            const z = ++nextZRef.current
            const target = aiWindows.find((w) => w.id === id)
            setAiWindows((p) => p.map((w) => (w.id === id ? { ...w, z, minimized: false } : w)))
            setActiveWinRef({ kind: 'ai', id })
            if (target) {
              dispatchContextEvent({
                type: 'window_focus',
                window: {
                  id: target.id,
                  title: target.title,
                  app_id: target.verb,
                  backend: target.htmlSource ? 'html' : target.engine === 'mcp-ui' ? 'mcp-ui' : 'a2ui',
                },
              })
            }
          }}
          onMove={(id, x, y) => {
            setAiWindows((p) =>
              p.map((w) => (w.id === id ? clampExistingWindowRect({ ...w, x, y }, isEmbedded, windowRectOpts) : w)),
            )
          }}
          onResize={(id, width, height) => {
            setAiWindows((p) =>
              p.map((w) => {
                if (w.id !== id) return w
                const clamped = clampWindowResizeRect({ x: w.x, y: w.y, w: width, h: height }, isEmbedded, windowRectOpts)
                return { ...w, ...clamped }
              }),
            )
          }}
          onToggleMaximize={(id) => {
            setAiWindows((p) =>
              p.map((w) => {
                if (w.id !== id) return w
                const nextMax = !w.maximized
                return nextMax ? { ...w, maximized: true } : { ...w, ...computeRestoredFloatingRect(w, isEmbedded, windowRectOpts), maximized: false }
              }),
            )
          }}
          onMinimize={(id) => {
            const nextAi = aiWindows.map((w) => (w.id === id ? { ...w, minimized: true } : w))
            setAiWindows(nextAi)
            syncRemainingTopWindowContext(basicWindows, nextAi, childHydraWindows)
          }}
          onClose={(id) => {
            const nextAi = aiWindows.filter((w) => w.id !== id)
            setAiWindows(nextAi)
            syncRemainingTopWindowContext(basicWindows, nextAi, childHydraWindows)
          }}
          onUndo={(id) => {
            setAiWindows((p) =>
              p.map((w) => {
                if (w.id !== id || !w.history || w.history.length === 0) return w
                const hist = [...w.history]
                const prevSnap = hist.pop()!
                return {
                  ...w,
                  title: prevSnap.title,
                  subtitle: prevSnap.subtitle,
                  prompt: prevSnap.prompt,
                  engine: prevSnap.engine,
                  htmlSource: prevSnap.htmlSource,
                  a2uiSource: prevSnap.a2uiSource,
                  actions: prevSnap.actions,
                  history: hist,
                  error: undefined,
                }
              }),
            )
          }}
          onRetry={(win) => {
            void spawnOrUpdateDynamicUi(win.prompt, {
              verb: win.verb,
              existingWindowId: win.id,
              surfaceId: win.surfaceId,
              previousHtml: win.htmlSource,
              currentSpec: win.a2uiSource || win.htmlSource,
            })
          }}
          onAction={handleDynamicWindowAction}
          onOpenInBrowser={(url) => openBasicWindow('browser', url)}
          onHandoff={(win, toAgent) => void handleDynamicWindowHandoff(win, toAgent)}
          onFollowUp={(win, text) => {
            void spawnOrUpdateDynamicUi(`${win.prompt} — ${text}`, {
              verb: win.verb,
              existingWindowId: win.id,
              surfaceId: win.surfaceId,
              previousHtml: win.htmlSource,
              currentSpec: win.a2uiSource || win.htmlSource,
            })
          }}
        />
        )}

        {/* 1F. Live Drag-to-Edge Smart Snap-Zone Translucent Preview */}
        {snapPreviewZone && (() => {
          const previewRect = computeSnapZoneRect(snapPreviewZone, isEmbedded, windowRectOpts)
          return (
            <div
              data-uprize-snap-preview={snapPreviewZone}
              aria-hidden="true"
              style={{
                left: previewRect.x,
                top: previewRect.y,
                width: previewRect.w,
                height: previewRect.h,
              }}
              className="dg-snap-preview pointer-events-none absolute z-[38] flex items-center justify-center"
            >
              <div className="rounded-[var(--dg-radius-sm,8px)] border border-white/15 bg-[#07080b]/94 px-3 py-1.5 font-mono text-[11px] font-medium text-[var(--dg-fg,#f1f5f9)] shadow-lg">
                {WINDOW_SNAP_ZONE_LABELS[snapPreviewZone]}
              </div>
            </div>
          )
        })()}
      </div>

      {/* Spatial Alt+Tab / Alt+` Window Switcher HUD */}
      {windowSwitcherOpen && switchableWindows.length > 0 && (
        <div
          data-uprize-window-switcher="true"
          role="dialog"
          aria-modal="true"
          aria-label="Switch open window"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setWindowSwitcherOpen(false)
              setWindowSwitcherKey(null)
            }
          }}
          className="dg-modal-backdrop pointer-events-auto fixed inset-0 z-[58] flex items-center justify-center bg-[#04060a]/55 px-4 backdrop-blur-md"
        >
          <div
            style={{
              background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)',
              borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
              boxShadow: 'var(--dg-shadow-lg)',
              borderRadius: 'var(--dg-radius-lg, 16px)',
            }}
            className="dg-modal-surface relative w-full max-w-[680px] overflow-hidden border p-4"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px"
              style={{
                background:
                  'radial-gradient(55% 100% at 50% 0%, color-mix(in srgb, var(--dg-accent, #38bdf8) 55%, transparent), transparent 100%)',
              }}
            />
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--dg-accent,#38bdf8)]">
                <AppWindow className="h-3.5 w-3.5" />
                <span>Switch Window</span>
              </div>
              <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                Alt+Tab / ←→ · Enter Focus · Esc Cancel
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
              {switchableWindows.map((win) => {
                const key = `${win.kind}:${win.id}`
                const selected = key === windowSwitcherKey
                return (
                  <button
                    key={key}
                    type="button"
                    data-switcher-item={key}
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => commitWindowSwitcher(key)}
                    style={{
                      borderColor: selected
                        ? 'color-mix(in srgb, var(--dg-accent, #38bdf8) 65%, white 10%)'
                        : 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))',
                      background: selected
                        ? 'color-mix(in srgb, var(--dg-accent, #38bdf8) 14%, var(--dg-bg-elevated, #141824))'
                        : 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 72%, transparent)',
                      borderRadius: 'var(--dg-radius-md, 12px)',
                    }}
                    className="flex items-center gap-2.5 border px-3 py-2.5 text-left transition-colors duration-[140ms] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))]"
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        win.minimized
                          ? 'bg-[var(--dg-warn,#f5a642)]'
                          : selected
                            ? 'bg-[var(--dg-accent,#38bdf8)]'
                            : 'bg-[var(--dg-good,#34d399)]'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                        {win.title}
                      </div>
                      <div className="font-mono text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">
                        {win.minimized ? 'Minimized' : win.kind === 'ai' ? 'AI Window' : 'OS Window'}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Quick Task Floating Drawer */}
      {showTaskBar && (
        <form
          onSubmit={handleAddTask}
          className="fixed left-1/2 top-[42px] z-[55] flex w-[min(480px,92vw)] -translate-x-1/2 items-center gap-2 rounded-2xl border border-sky-400/40 bg-[#060C0A]/94 px-3.5 py-2 backdrop-blur-md shadow-2xl"
        >
          <span className="font-mono text-[10px] uppercase text-sky-300">+ {activeVerb.label}</span>
          <input
            ref={taskRef}
            value={taskInput}
            onChange={(e) => setTaskInput(e.target.value)}
            placeholder={`Pin a task to ${activeVerb.label}...`}
            className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-sky-500/20 px-2.5 py-1 font-mono text-[10px] font-semibold text-sky-200 hover:bg-sky-500/30"
          >
            Pin
          </button>
          <button type="button" onClick={() => setShowTaskBar(false)} className="text-slate-400 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      {/* Enlarged 3D Planet Earth Explorer (exclusively in FAIRIES Spatial OS) */}
      {earthExpanded && activeOsTier === 'fairies' && (
        <ShadowBrokerEarthGlobe
          headlines={headlines}
          accentHex={effectiveAccentHex}
          expanded
          onExpandedChange={(open) => {
            setEarthExpanded(open)
          }}
          onOpenShadowBrokerWindow={() =>
            void spawnOrUpdateDynamicUi('Generate a live global news & signal tracker dashboard', { verb: 'news' })
          }
          onAskOsint={(p) => void spawnOrUpdateDynamicUi(p, { verb: 'news' })}
        />
      )}

      {/* 3D Spatial Rolodex (Alt+R) */}
      {rolodexOpen && (
      <SpatialRolodex
        open={rolodexOpen}
        items={rolodexItems}
        syncState={rolodexSyncState}
        accentHex={effectiveAccentHex}
        activeDeck={rolodexDeck}
        activeOsTier={activeOsTier}
        nativeApps={nativeAppsCatalog}
        openWindows={waybarWindows}
        onDeckChange={(d) => {
          setRolodexDeck(d)
          const idx = ROLODEX_BAR_SUBDECKS.findIndex((s) => s.id === d)
          if (idx >= 0) setRolodexSubIdx(idx)
        }}
        onClose={() => toggleRolodex(false)}
        onLaunch={launchRolodexItem}
        onLaunchNativeApp={(app) => {
          toggleRolodex(false)
          void handleLaunchNativeApp(app, activeOsTier)
        }}
        onFocusWindow={focusWindowById}
        onCloseWindow={closeWindowById}
        onToggleFavorite={toggleRolodexFavorite}
        onAddItem={addRolodexItem}
        onRemoveItem={removeRolodexItem}
        onFlipPulse={firePulse}
      />
      )}

      {/* 100% Native Zero-Aitherium UprizeOS Copilot Drawer (Alt+C) */}
      <SpatialCopilotDrawer
        open={copilotOpen}
        accentHex={effectiveAccentHex}
        tier={activeOsTier}
        voiceListening={voiceListening}
        hideEdgeHandle={isEmbedded || activeOsTier === 'hearth' || workspace === 2 || (workspace === 4 && activeOsTier === 'fairies')}
        dynamicWindows={aiWindows}
        onOpenChange={(next) => toggleCopilot(next)}
        onPulse={firePulse}
        onToggleVoice={triggerVoice}
        onPopToWindow={(prompt, verb, prebuilt) => {
          if (isNativeSpatialDesktop() && invokeNativeSpatial('a2ui.spawn', { prompt })) {
            setStaged(false)
            setRolodexOpen(false)
            setRadialOpen(false)
            setEarthExpanded(false)
            setFieldOnly(false)
            pushDispatch('AI APP', `Spawned ${prompt.slice(0, 48)}`)
            firePulse()
            return
          }
          if (prebuilt && (prebuilt.htmlSource || prebuilt.a2uiSource)) {
            const winId = `aiw_${Date.now().toString(36)}`
            const z = ++nextZRef.current
            const popRect = computeBoundedWindowRect(960, 640, aiWindows.length, isEmbedded, windowRectOpts)
            setStaged(false)
            setRolodexOpen(false)
            setRadialOpen(false)
            setEarthExpanded(false)
            setFieldOnly(false)
            setAiWindows((prev) => [
              ...prev,
              {
                id: winId,
                ownerTier: activeOsTier,
                surfaceId: `up_${verb || 'create'}_${Date.now().toString(36)}`,
                title: prebuilt.title || prompt.slice(0, 34),
                subtitle: prebuilt.subtitle || 'Live AI-Generated Interactive App',
                prompt,
                verb: verb || activeVerb.id,
                accent: prebuilt.accent || ACCENT_HEX,
                engine: prebuilt.engine || (prebuilt.htmlSource ? 'local-html' : 'a2ui-compiler'),
                htmlSource: prebuilt.htmlSource,
                a2uiSource: prebuilt.a2uiSource,
                actions: prebuilt.actions || [],
                history: [],
                loading: false,
                minimized: false,
                maximized: shouldDefaultWindowMaximized(isEmbedded),
                x: popRect.x,
                y: popRect.y,
                w: popRect.w,
                h: popRect.h,
                z,
              },
            ])
            setActiveWinRef({ kind: 'ai', id: winId })
            setBarLane('window')
            dispatchContextEvent({
              type: 'window_focus',
              window: {
                id: winId,
                title: prebuilt.title || prompt.slice(0, 34),
                app_id: verb || activeVerb.id,
                backend: prebuilt.htmlSource ? 'html' : 'a2ui',
              },
            })
            pushDispatch('AI APP', `Popped ${prebuilt.title || 'App'} to Desktop`)
            return
          }
          void spawnOrUpdateDynamicUi(prompt, { verb })
        }}
        onMountMcpUi={spawnMcpUiWindow}
        onFocusDynamicWindow={(id) => focusWindowById(id, 'ai')}
      />

      {/* Extensions & Shop Drawer (Alt+X) */}
      {extensionsOpen && (
      <ExtensionStoreDrawer
        open={extensionsOpen}
        initialTab={extensionsTab}
        accentHex={effectiveAccentHex}
        activeOsTier={activeOsTier}
        onOpenChange={(next) => toggleExtensions(next)}
        onBackendChanged={(snap) => setBackendSnap(snap)}
        onLaunchEcosystemApp={(app) => {
          toggleExtensions(false)
          const sl = app.slug.toLowerCase()
          if (sl === 'salescompel') openBasicWindow('salescompel')
          else if (sl === 'zeroauthy') openBasicWindow('zeroauthy')
          else if (sl === 'gidora' || sl === 'servidora' || sl === 'sophidora' || sl === 'whisperwell' || sl === 'serenehr' || sl === 'greetwell' || sl === 'datawell' || sl === 'signxline') {
            setOccupySaasLaunchCmd({ nonce: Date.now(), tab: sl as OccupySaasTab, org: hydraOrg })
            openBasicWindow('occupysaas')
          } else if (sl === 'hydra-ops') {
            setA2aLaunchCmd({ nonce: Date.now(), tab: 'hydra', org: hydraOrg })
            openBasicWindow('a2a_studio')
          } else if (sl === 'awsh') openBasicWindow('terminal')
          else if (sl === 'aither-strata' || sl === 'aitherone') openBasicWindow('files')
          else if (sl === 'aither-mail') openBasicWindow('proton')
          else if (sl === 'uprize-roles') openBasicWindow('server_manager')
          else if (sl === 'aitherbrowser') openBasicWindow('browser')
          else openBasicWindow('browser', app.launchUrl)
        }}
        onPinToRolodex={(app) => {
          const sl = app.slug.toLowerCase()
          const nativeTarget =
            sl === 'salescompel' || sl === 'zeroauthy' || sl === 'files' || sl === 'terminal' || sl === 'browser'
              ? sl
              : null
          addRolodexItem({
            title: app.name,
            subtitle: app.tagline,
            kind: nativeTarget ? 'app' : 'url',
            target: nativeTarget || app.launchUrl,
            deck: app.category === 'OccupySaaS' || app.category === 'Operations' ? 'Ops' : app.category === 'Creative' ? 'Create' : 'Custom',
            favorite: true,
            openMode: nativeTarget ? 'window' : 'tab',
          })
          pushDispatch('APPS', `Pinned ${app.name} to Rolodex`)
        }}
        onSummonPersona={(personaId, prompt, flagshipApp) => {
          toggleExtensions(false)
          if (flagshipApp && isPlatformBridgeAvailable()) {
            void handleLaunchNativeApp(flagshipApp, activeOsTier)
          } else {
            void summonAgentUiDirectly(personaId, prompt)
          }
        }}
        onOpenEditions={(tier) => openEditionsModal(tier)}
      />
      )}

      {/* Aither Two-Tier Personal ↔ Company Brain & Local Intelligence Hub (Alt+B) */}
      {brainOpen && (
      <AitherBrainDrawer
        open={brainOpen}
        tier={activeOsTier}
        initialTab={brainTab}
        accentHex={effectiveAccentHex}
        onOpenChange={(next) => toggleBrain(next)}
        onOpenInWorkspace={(prompt) => {
          setBrainOpen(false)
          void spawnOrUpdateDynamicUi(prompt, { verb: 'research' })
        }}
      />
      )}

      {/* Dynamic MCP-to-UI Auto-Projection Floating Panel (M5) */}
      {mcpUiOpen && (
        <div
          data-uprize-mcp-ui-panel="true"
          className="pointer-events-auto fixed bottom-[calc(var(--awnix-bottom-inset,60px)+58px)] right-5 z-[48] w-[min(460px,92vw)]"
        >
          <div className="relative">
            <button
              type="button"
              onClick={() => setMcpUiOpen(false)}
              aria-label="Close MCP-to-UI projector"
              className="absolute right-2.5 top-2.5 z-10 rounded-lg border border-white/10 bg-black/50 p-1 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <McpUiProjectorCard
              pack="salescompel"
              toolName="deals.list"
              accentHex={effectiveAccentHex}
              autoProject
              onActionResult={(label) => pushDispatch('MCP-UI', label)}
              onHotbarActions={(acts) => {
                setMcpHotbarActions(acts)
                if (acts.length > 0 && !hasActiveWindow) setBarLane('window')
              }}
            />
          </div>
        </div>
      )}

      {/* Concentric 2-Tier Radial Quick Menu (Alt+Space / Right-Click Desktop) */}
      {radialOpen && (
      <RadialQuickMenu
        open={radialOpen}
        wedges={radialWedges}
        accentHex={effectiveAccentHex}
        onClose={() => setRadialOpen(false)}
        onPulse={firePulse}
      />
      )}

      {/* Hold-Alt Super / Alt Chord HUD */}
      {altHeld && !radialOpen && (
      <SuperAltChordHud visible={altHeld && !radialOpen} accentHex={effectiveAccentHex} />
      )}

      {/* Built-in Orientation, Enterprise Demo, Self-Service Download & OccupySaaS Dev Onboarding */}
      {onboardingOpen && (
      <UprizeOnboardingModal
        open={onboardingOpen}
        activeOsTier={activeOsTier}
        initialTab={onboardingTab}
        accentHex={effectiveAccentHex}
        onClose={() => setOnboardingOpen(false)}
        onTryGenerateApp={(prompt, verb) => void spawnOrUpdateDynamicUi(prompt, { verb })}
        onTryOpenTerminal={() => openBasicWindow('terminal')}
        onTryOpenEarth={() => { setActiveOsTier('fairies'); setEarthExpanded(true) }}
        onTryOpenAgents={() => selectWorkspace(2)}
        onTryVoice={triggerVoice}
        onTryOpenRadial={() => { setRolodexOpen(false); setRadialOpen(true); firePulse() }}
        onTryOpenWorkOs={() => openBasicWindow('workos')}
        onTryOpenCrm={() => openBasicWindow('salescompel')}
        onTryOpenBackends={() => {
          setExtensionsTab('backends')
          toggleExtensions(true)
        }}
        onTryToggleXr={() => {
          if (!xrOptics.enabled) updateXrOptics({ enabled: true })
          setXrHudOpen(true)
          setBarLane('xr')
        }}
        onTryOpenServerManager={() => openBasicWindow('server_manager')}
        onTryOpenServerOobe={() => setServerOobeOpen(true)}
        onOpenEditions={(tier) => openEditionsModal(tier)}
      />
      )}

      {/* Commercial OS Editions & Licensing Modal (Monthly + Outright + HTTP 402 Entitlement Handling) */}
      {editionsOpen && (
      <OsEditionUpgradeModal
        open={editionsOpen}
        activeOsTier={activeOsTier}
        focusTier={editionsFocusTier}
        entitlementError={editionsEntitlementError}
        isDesktopHost={isDesktopHostOrigin()}
        onClose={() => {
          setEditionsOpen(false)
          setEditionsEntitlementError(null)
        }}
        onSelectEdition={(tier) => void handleSwitchStage(tier)}
      />
      )}

      {/* 4-Step UprizeOS Server First-Boot OOBE Modal */}
      {serverOobeOpen && (
      <ServerOobeModal
        open={serverOobeOpen}
        accentHex={effectiveAccentHex}
        onClose={() => setServerOobeOpen(false)}
        onOpenServerManager={(blueprintId) => {
          if (blueprintId) {
            setServerLaunchCmd({ nonce: Date.now(), tab: 'blueprints', planBlueprintId: blueprintId })
          }
          openBasicWindow('server_manager')
        }}
      />
      )}

      {/* Native Mobile Touch Dock (< 768px — suppressed when embedded in openaw.org iframe) */}
      {!isEmbedded && (
      <nav
        aria-label="UprizeOS Mobile Dock"
        className="pointer-events-auto fixed inset-x-0 bottom-0 z-[45] flex h-[62px] items-center justify-around border-t border-sky-400/25 bg-[#06090F]/96 px-1.5 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md md:hidden"
      >
        <button
          type="button"
          onClick={() => { setRolodexOpen(false); setEarthExpanded(false); setOnboardingOpen(false); setRadialOpen((v) => !v); firePulse() }}
          className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 font-mono text-[10px] ${
            radialOpen ? 'text-sky-300' : 'text-slate-300'
          }`}
        >
          <Compass className="h-4 w-4" />
          <span>Radial</span>
        </button>
        <button
          type="button"
          onClick={triggerVoice}
          className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 font-mono text-[10px] ${
            voiceListening ? 'text-sky-300 animate-pulse' : 'text-slate-300'
          }`}
        >
          <Mic className="h-4 w-4" />
          <span>{voiceListening ? 'Live' : 'Voice'}</span>
        </button>
        <button
          type="button"
          onClick={() => { setRadialOpen(false); setEarthExpanded(false); setOnboardingOpen(false); toggleRolodex() }}
          className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 font-mono text-[10px] ${
            rolodexOpen ? 'text-amber-300' : 'text-slate-300'
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Apps</span>
        </button>
        {activeOsTier === 'fairies' && (
        <button
          type="button"
          onClick={() => { setRadialOpen(false); setRolodexOpen(false); setOnboardingOpen(false); setEarthExpanded((v) => !v); firePulse() }}
          className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 font-mono text-[10px] ${
            earthExpanded ? 'text-amber-300' : 'text-slate-300'
          }`}
        >
          <Globe2 className="h-4 w-4" />
          <span>Earth</span>
        </button>
        )}
        <button
          type="button"
          onClick={() => openOnboarding('occupysaas')}
          className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 font-mono text-[10px] ${
            onboardingOpen ? 'text-sky-300' : 'text-sky-200'
          }`}
        >
          <Rocket className="h-4 w-4" />
          <span>Setup</span>
        </button>
      </nav>
      )}

      {/* Bottom-Left Symmetric 4-Tier OS Progression Pill (hidden when embedded or smoothly tucked when an active window owns full canvas so it NEVER obscures window content) */}
      {!isEmbedded && (
      <div
        data-uprize-stage-pill="true"
        role="group"
        aria-hidden={hasActiveWindow}
        aria-label="4-Tier OS progression: HearthOS, AitherOS, UprizeOS, FAIRIES, Zen"
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 88%, transparent)',
          borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
          boxShadow: 'var(--dg-shadow-md)',
          transitionTimingFunction: 'var(--dg-ease-fluid, cubic-bezier(0.22, 1, 0.36, 1))',
        }}
        className={`fixed bottom-[calc(var(--awnix-bottom-inset,60px)+8px)] left-3 z-30 hidden items-center gap-0.5 rounded-full border p-1 font-sans text-[10.5px] backdrop-blur-md transition-[opacity,transform] duration-[180ms] md:flex min-[1400px]:left-5 min-[1400px]:text-[11.5px] ${
          hasActiveWindow ? 'pointer-events-none translate-y-3 opacity-0' : 'pointer-events-auto translate-y-0 opacity-100'
        }`}
      >
        <button
          type="button"
          data-uprize-stage-btn="hearth"
          aria-pressed={activeOsTier === 'hearth' && shellMode !== 'zen'}
          disabled={stageSwitching !== null}
          onClick={() => void handleSwitchStage('hearth')}
          title="Tier 1: HearthOS — Free Forever Personal Desktop (Pure ISO + openaw.org)"
          className={`whitespace-nowrap rounded-full px-2 py-1 transition min-[1400px]:px-3 ${
            activeOsTier === 'hearth' && shellMode !== 'zen'
              ? 'border border-amber-400/55 bg-amber-500/20 font-semibold text-amber-200'
              : stageSwitching === 'hearth'
                ? 'border border-amber-400/50 bg-amber-500/20 font-medium text-amber-200 animate-pulse'
                : 'border border-transparent font-medium text-slate-400 hover:bg-white/[0.05] hover:text-amber-200'
          }`}
        >
          ✿ HearthOS
        </button>
        <button
          type="button"
          data-uprize-stage-btn="aitheros"
          aria-pressed={activeOsTier === 'aitheros' && shellMode !== 'zen'}
          disabled={stageSwitching !== null}
          onClick={() => void handleSwitchStage('aitheros')}
          title="Tier 2: AitherOS — Premium Commercial Upgrade ($29/mo · $249 outright)"
          className={`whitespace-nowrap rounded-full px-2 py-1 transition min-[1400px]:px-3 ${
            activeOsTier === 'aitheros' && shellMode !== 'zen'
              ? 'border border-sky-400/55 bg-sky-500/20 font-semibold text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.28)]'
              : stageSwitching === 'aitheros'
                ? 'border border-sky-400/50 bg-sky-500/20 font-medium text-sky-200 animate-pulse'
                : 'border border-transparent font-medium text-slate-400 hover:bg-white/[0.05] hover:text-sky-200'
          }`}
        >
          ◈ AitherOS
        </button>
        <button
          type="button"
          data-uprize-stage-btn="uprizeos"
          aria-pressed={activeOsTier === 'uprizeos' && shellMode !== 'zen'}
          onClick={() => void handleSwitchStage('uprizeos')}
          title="Tier 3: UprizeOS — Premium Commercial Upgrade ($99/mo · $999 outright · unlimited seats/node)"
          className={`whitespace-nowrap rounded-full px-2 py-1 transition min-[1400px]:px-3 ${
            activeOsTier === 'uprizeos' && shellMode !== 'zen'
              ? 'border border-sky-400/45 bg-sky-500/18 font-semibold text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.22)]'
              : 'border border-transparent font-medium text-slate-400 hover:bg-white/[0.05] hover:text-sky-200'
          }`}
        >
          ▲ UprizeOS
        </button>
        <button
          type="button"
          data-uprize-stage-btn="fairies"
          aria-pressed={activeOsTier === 'fairies' && shellMode !== 'zen'}
          disabled={stageSwitching !== null}
          onClick={() => void handleSwitchStage('fairies')}
          title="Tier 4: FAIRIES — Premium Commercial Upgrade ($499/mo · $2,999 outright/node · Enterprise)"
          className={`whitespace-nowrap rounded-full px-2 py-1 transition min-[1400px]:px-3 ${
            activeOsTier === 'fairies' && shellMode !== 'zen'
              ? 'border border-amber-400/55 bg-amber-500/20 font-semibold text-amber-200'
              : stageSwitching === 'fairies'
                ? 'border border-amber-400/50 bg-amber-500/20 font-medium text-amber-200 animate-pulse'
                : 'border border-transparent font-medium text-amber-300/85 hover:bg-white/[0.05] hover:text-amber-200'
          }`}
        >
          ✦ FAIRIES
        </button>
        <button
          type="button"
          data-uprize-stage-btn="zen"
          aria-pressed={shellMode === 'zen'}
          disabled={stageSwitching !== null}
          onClick={() => void handleSwitchStage('zen')}
          title="Zen Mode — Distraction-free OpenAW app & UI (toggle out anytime)"
          className={`whitespace-nowrap rounded-full px-1.5 py-1 transition min-[1400px]:px-2.5 ${
            shellMode === 'zen'
              ? 'border border-sky-400/55 bg-sky-500/20 font-semibold text-sky-200'
              : stageSwitching === 'zen'
                ? 'border border-sky-400/50 bg-sky-500/20 font-medium text-sky-200 animate-pulse'
                : 'border border-transparent font-medium text-slate-300 hover:bg-white/[0.05] hover:text-white'
          }`}
        >
          ◎ Zen
        </button>
        <span className="mx-0.5 h-3.5 w-px bg-white/15" aria-hidden="true" />
        <button
          type="button"
          data-uprize-editions-btn="true"
          onClick={() => openEditionsModal(activeOsTier)}
          title="Compare OS Editions, Monthly & Outright Pricing, Free HearthOS ISO, and AitherShop Upgrades"
          className="whitespace-nowrap rounded-full border border-amber-400/40 bg-amber-500/14 px-2 py-1 font-medium text-amber-200 transition hover:border-amber-400/65 hover:bg-amber-500/22 min-[1400px]:px-2.5"
        >
          Upgrade
        </button>
        <span className="mx-0.5 h-3.5 w-px bg-white/15" aria-hidden="true" />
        <div ref={themePickerRef} className="relative">
          <button
            type="button"
            data-uprize-appearance-btn="true"
            aria-expanded={themePickerOpen}
            aria-label={`Theme: ${activeDarkglassPreset.label}`}
            onClick={() => setThemePickerOpen((v) => !v)}
            title={`Theme: ${activeDarkglassPreset.label} — Switch Aitherium DarkGlass theme across all 4 OS editions`}
            className="flex h-7 items-center justify-center gap-1.5 rounded-full border border-white/[0.10] bg-white/[0.04] px-2 py-1 font-medium text-slate-200 transition hover:bg-white/[0.08] min-[1400px]:h-auto min-[1400px]:px-2.5"
          >
            <span
              className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border"
              style={{
                backgroundColor: activeDarkglassPreset.swatch,
                borderColor: activeDarkglassPreset.accent,
              }}
              aria-hidden="true"
            />
            <span className="hidden min-[1400px]:inline">{activeDarkglassPreset.short}</span>
          </button>
          {themePickerOpen && !hasActiveWindow && (
            <div
              data-uprize-theme-popover="true"
              role="menu"
              aria-label="Aitherium DarkGlass Themes"
              style={{
                background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)',
                borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.10))',
                boxShadow: 'var(--dg-shadow-popover)',
              }}
              className="dg-popover absolute bottom-full left-0 mb-2 flex flex-wrap items-center gap-1 rounded-[var(--dg-radius-md,12px)] border p-1.5 sm:flex-nowrap"
            >
              {DARKGLASS_THEME_PRESETS.map((pal) => {
                const isSel = pal.id === darkglassTheme
                return (
                  <button
                    key={pal.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSel}
                    data-uprize-theme-opt={pal.id}
                    title={`${pal.label} — ${pal.desc}`}
                    onClick={() => void handleSelectDarkglassTheme(pal.id)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                      isSel
                        ? 'border border-white/20 bg-white/[0.10] font-semibold text-white'
                        : 'border border-transparent text-slate-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full border"
                      style={{ backgroundColor: pal.swatch, borderColor: pal.accent }}
                      aria-hidden="true"
                    />
                    <span>{pal.short}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Bottom-Right Minimal Context-Adaptive Utility Pill (hidden when embedded or smoothly tucked when an active window owns full canvas so it NEVER obscures window content) */}
      {!isEmbedded && (
      <div
        data-uprize-platform-pill="true"
        role="group"
        aria-hidden={hasActiveWindow}
        aria-label="Context-adaptive compute, apps, and control actions"
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 88%, transparent)',
          borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
          boxShadow: 'var(--dg-shadow-md)',
          transitionTimingFunction: 'var(--dg-ease-fluid, cubic-bezier(0.22, 1, 0.36, 1))',
        }}
        className={`fixed bottom-[calc(var(--awnix-bottom-inset,60px)+8px)] right-3 z-30 hidden items-center gap-1 rounded-full border p-1 font-sans text-[10.5px] backdrop-blur-md transition-[opacity,transform] duration-[180ms] md:flex min-[1400px]:right-5 min-[1400px]:text-[11.5px] ${
          hasActiveWindow ? 'pointer-events-none translate-y-3 opacity-0' : 'pointer-events-auto translate-y-0 opacity-100'
        }`}
      >
        <button
          type="button"
          aria-pressed={extensionsOpen && extensionsTab === 'backends'}
          onClick={() => {
            if (extensionsOpen && extensionsTab === 'backends') {
              toggleExtensions(false)
            } else {
              setExtensionsTab('backends')
              toggleExtensions(true)
            }
          }}
          title="AI Backends & Routing Mode — Local ($0), Hybrid Fusion & Cloud/BYOK"
          data-uprize-backend-pill="true"
          className={`rounded-full px-3 py-1 font-mono text-[11px] font-medium transition ${
            extensionsOpen && extensionsTab === 'backends'
              ? 'border border-white/20 bg-white/[0.10] font-semibold text-white'
              : 'border border-white/[0.08] bg-white/[0.03] text-slate-200 hover:bg-white/[0.07]'
          }`}
        >
          {backendSnap?.routing_mode === 'cloud_primary'
            ? '◈ Cloud'
            : backendSnap?.routing_mode === 'hybrid_fusion'
              ? '⇄ Hybrid'
              : backendSnap?.routing_mode === 'local_only'
                ? '⚡ Local $0'
                : '⚡ Local 1st'}
        </button>

        {isPureBusinessUprize ? (
          <>
            <button
              type="button"
              data-uprize-suite-pill="true"
              aria-pressed={hydraRailOpen}
              onClick={() => setHydraRailOpen((v) => !v)}
              title="Toggle 10-Headed Hydra Apps overlay drawer"
              className={`rounded-full px-2.5 py-1 font-medium transition ${
                hydraRailOpen
                  ? 'border border-sky-400/50 bg-sky-500/20 font-semibold text-sky-200'
                  : 'border border-transparent text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              ☰ Apps
            </button>
            <button
              type="button"
              data-uprize-store-pill="true"
              aria-pressed={extensionsOpen && extensionsTab === 'apps'}
              onClick={() => {
                if (extensionsOpen && extensionsTab === 'apps') {
                  toggleExtensions(false)
                } else {
                  setExtensionsTab('apps')
                  toggleExtensions(true)
                }
              }}
              title="Apps & Store — Find, Install & Pin all 30+ Aitherium, OccupySaaS & OpenAW apps"
              className={`rounded-full px-2.5 py-1 font-medium transition ${
                extensionsOpen && extensionsTab === 'apps'
                  ? 'border border-amber-400/50 bg-amber-500/20 font-semibold text-amber-200'
                  : 'border border-amber-400/25 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
              }`}
            >
              ⊞ Store
            </button>
            <button
              type="button"
              onClick={() => {
                setA2aLaunchCmd({ nonce: Date.now(), tab: 'hydra', org: hydraOrg })
                openBasicWindow('a2a_studio')
              }}
              data-uprize-a2a-pill="true"
              title="Autonomous Ops Morning Brief & A2A/MCP Studio"
              className="rounded-full border border-transparent px-2.5 py-1 font-medium text-slate-300 transition hover:bg-white/[0.06] hover:text-sky-200"
            >
              ✦ Brief
            </button>
            <button
              type="button"
              onClick={() => openBasicWindow('server_manager')}
              data-uprize-server-pill="true"
              title="UprizeOS Server Manager — Roles, awpatch, Blueprints & Ingress"
              className="rounded-full border border-sky-400/40 bg-sky-500/14 px-3 py-1 font-semibold text-sky-200 transition hover:bg-sky-500/24"
            >
              ▣ Server
            </button>
            <button
              type="button"
              data-uprize-connect-pill="true"
              onClick={() => openConnectWorkspace('aither_stack')}
              title="Connect Coding Agents (Antigravity, Claude Code, Codex, Cursor, Windsurf, Hermes), Remote MCPs, Local mcp.json &amp; External A2A/ACP"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 font-medium text-slate-100 transition hover:border-[var(--dg-accent,#38bdf8)]/50 hover:bg-[var(--dg-accent,#38bdf8)]/14 hover:text-white"
            >
              <Plug className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              <span>+ Connect</span>
            </button>
          </>
        ) : (
          <>
            {activeOsTier === 'fairies' && (
              <>
                <button
                  type="button"
                  data-fairies-platform-pill="true"
                  onClick={() => openFairiesPlatformCommand('software')}
                  title="FAIRIES · Research & Software Platform (Software Factory, Research Engine, 62 Forge Personas, Silicon)"
                  className="rounded-full border border-amber-400/45 bg-amber-500/18 px-3 py-1 font-semibold text-amber-200 transition hover:bg-amber-500/28"
                >
                  ✦ Platform
                </button>
                <button
                  type="button"
                  data-fairies-connect-pill="true"
                  onClick={() => openConnectWorkspace('aither_stack')}
                  title="Connect Coding Agents (Antigravity, Claude Code, Codex, Cursor, Windsurf, Hermes), Remote MCPs, Local mcp.json &amp; External A2A/ACP"
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 font-medium text-slate-100 transition hover:border-[var(--dg-accent,#38bdf8)]/50 hover:bg-[var(--dg-accent,#38bdf8)]/14 hover:text-white"
                >
                  <Plug className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                  <span>+ Connect</span>
                </button>
              </>
            )}
            <button
              type="button"
              data-uprize-suite-pill="true"
              aria-pressed={hydraRailOpen}
              onClick={() => setHydraRailOpen((v) => !v)}
              title="Toggle App Catalog (Projects · Completed Apps · Completed Solutions)"
              className={`rounded-full px-2.5 py-1 font-medium transition ${
                hydraRailOpen
                  ? 'border border-sky-400/50 bg-sky-500/20 font-semibold text-sky-200'
                  : 'border border-transparent text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              ☰ Apps
            </button>
            <button
              type="button"
              data-fairies-store-pill="true"
              aria-pressed={extensionsOpen && extensionsTab === 'apps'}
              onClick={() => {
                if (extensionsOpen && extensionsTab === 'apps') {
                  toggleExtensions(false)
                } else {
                  setExtensionsTab('apps')
                  toggleExtensions(true)
                }
              }}
              title="Apps & Store — Find, Install & Pin all 30+ Aitherium, OccupySaaS & OpenAW apps"
              className={`rounded-full px-2.5 py-1 font-medium transition ${
                extensionsOpen && extensionsTab === 'apps'
                  ? 'border border-amber-400/50 bg-amber-500/20 font-semibold text-amber-200'
                  : 'border border-amber-400/25 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
              }`}
            >
              ⊞ Store
            </button>
            <button
              type="button"
              aria-pressed={brainOpen}
              onClick={() => toggleBrain()}
              title="Aither Brain — Personal & Company Memory (Alt+B)"
              className={`rounded-full px-2.5 py-1 font-medium transition ${
                brainOpen
                  ? 'border border-sky-400/50 bg-sky-500/20 font-semibold text-sky-200'
                  : 'border border-transparent text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              ◈ Brain
            </button>
            <button
              type="button"
              aria-pressed={copilotOpen}
              onClick={() => toggleCopilot()}
              title="Toggle Aither Copilot Rail (Alt+C)"
              className={`rounded-full px-3 py-1 font-medium transition ${
                copilotOpen
                  ? 'border border-sky-400/50 bg-sky-500/20 font-semibold text-sky-200'
                  : 'border border-transparent text-slate-300 hover:bg-white/[0.06] hover:text-sky-200'
              }`}
            >
              ✦ Copilot
            </button>
          </>
        )}
      </div>
      )}

      {/* XREAL Spatial XR Command Deck — ONLY mounts when explicitly opened (never auto-floats over bottom bars!) */}
      {xrHudOpen && (
        <XrSpatialHud
          optics={xrOptics}
          open={xrHudOpen}
          initialTab={xrHudTab}
          workspace={workspace}
          hostStatus={xrHostStatus}
          onClose={() => setXrHudOpen(false)}
          onOpenTab={(t) => {
            setXrHudTab(t)
            setXrHudOpen(true)
          }}
          onUpdateOptics={updateXrOptics}
          onExecuteAction={executeXrAction}
          onSelectWorkspace={selectWorkspace}
          onOpenRadial={() => { setRolodexOpen(false); setRadialOpen((v) => !v); firePulse() }}
          onToggleVoice={triggerVoice}
          onSpreadWindowsArc={spreadWindowsInXrArc}
          onHostStatusChange={setXrHostStatus}
        />
      )}

      {/* Unified Adaptive Action Bar + Open/Minimized Windows Tray (Work & FAIRIES in BOTH standalone & ?embed=1) */}
      {(() => {
        const isWorkOrFairies = workspaceChrome.isWorkOrFairies
        if (!workspaceChrome.showAdaptiveBar) return null
        const tierKey = (activeOsTier as AdaptiveTierKey) || 'uprizeos'
        const rankedItems = rankAdaptiveCatalog(tierKey, hydraOrg, adaptiveBarState)
        const runAdaptiveItem = (itemId: string) => {
          trackAdaptiveUsage(itemId)
          if (itemId === 'salescompel' || itemId === 'zeroauthy' || itemId === 'server_manager' || itemId === 'terminal' || itemId === 'files' || itemId === 'a2a_studio' || itemId === 'openaw' || itemId === 'proton') {
            openBasicWindow(itemId)
            return
          }
          if (itemId === 'swarms') {
            selectWorkspace(2)
            return
          }
          if (itemId === 'earth') {
            setEarthExpanded(true)
            return
          }
          if (itemId === 'a30_a2a') {
            spawnMcpUiWindow(`https://a30.sh/?embed=1&from=fairies&workspace=${encodeURIComponent(hydraOrg)}`, 'A2A Engine · a30.sh')
            return
          }
          if (itemId === 'fabric') {
            if (activeOsTier === 'fairies') openFairiesPlatformCommand('silicon')
            else {
              selectVerb('fabric')
              void spawnOrUpdateDynamicUi(`Inspect FAIRIES GPU Cluster Fabric & MicroScheduler routes for workspace ${hydraOrg}`, { verb: 'fabric' })
            }
            return
          }
          if (itemId === 'platform_command' || itemId === 'software_factory') {
            openFairiesPlatformCommand('software')
            return
          }
          if (itemId === 'research_engine') {
            openFairiesPlatformCommand('research')
            return
          }
          if (itemId === 'personas') {
            openFairiesPlatformCommand('personas')
            return
          }
          if (itemId === 'silicon') {
            openFairiesPlatformCommand('silicon')
            return
          }
          if (itemId === 'connect_workspace' || itemId === 'connect') {
            openConnectWorkspace('aither_stack')
            return
          }
          if (itemId === 'models') {
            setA2aLaunchCmd({ nonce: Date.now(), tab: 'a2a', org: hydraOrg })
            openBasicWindow('a2a_studio')
            return
          }
          if (itemId === 'mesh') {
            openBasicWindow('server_manager')
            return
          }
          if (itemId === 'ai_brief') {
            void spawnOrUpdateDynamicUi(`Generate executive operational brief for workspace ${hydraOrg}`, { verb: 'finance' })
            return
          }
          if (
            itemId === 'servidora' ||
            itemId === 'gidora' ||
            itemId === 'signxline' ||
            itemId === 'sophidora' ||
            itemId === 'whisperwell' ||
            itemId === 'serenehr' ||
            itemId === 'greetwell' ||
            itemId === 'datawell' ||
            itemId === 'hydra_ops'
          ) {
            spawnChildWindow({ hydraTab: itemId, title: itemId.charAt(0).toUpperCase() + itemId.slice(1).replace('_', ' ') })
          }
        }
        return (
          <div className={isWorkOrFairies ? 'block' : 'hidden md:block'}>
            <AdaptiveActionBar
              brandGlyph="▲"
              lane={barLane}
              laneTitle={adaptiveBar.laneTitle}
              subDeckLabel={adaptiveBar.subDeckLabel}
              subDeckIndex={adaptiveBar.subDeckIndex}
              subDeckCount={adaptiveBar.subDeckCount}
              accentHex={effectiveAccentHex}
              slots={adaptiveBar.slots}
              openWindows={taskbarWindows}
              hasActiveWindow={hasActiveWindow}
              showWindowStripAttr={isWorkOrFairies}
              embeddedMode={isEmbedded}
              adaptiveControls={{
                enabled: adaptiveBarState.enabled,
                popoverOpen: adaptivePopoverOpen,
                scopeLabel: `${activeOsTier.toUpperCase()} · w/${hydraOrg}`,
                items: rankedItems.map((it) => ({
                  id: it.id,
                  label: it.label,
                  icon: it.icon,
                  hint: it.hint,
                  accent: it.accent,
                  count: it.count,
                  pinned: it.pinned,
                  onRun: () => runAdaptiveItem(it.id),
                  onTogglePin: () =>
                    setAdaptiveBarState((prev) => toggleAdaptivePin(prev, tierKey, hydraOrg, it.id)),
                })),
                onTogglePopover: () => setAdaptivePopoverOpen((v) => !v),
                onToggleEnabled: (next) => {
                  setAdaptiveBarState((prev) => setAdaptiveBarEnabled(prev, next))
                  if (!next) setAdaptivePopoverOpen(false)
                },
                onResetLearned: () =>
                  setAdaptiveBarState((prev) => resetAdaptiveLearned(prev, tierKey, hydraOrg)),
              }}
              contextBadge={{
                windowLabel: contextEnvelope.active_window.sensitive
                  ? '[REDACTED]'
                  : contextEnvelope.active_window.title,
                privacyLabel: contextEnvelope.privacy_tier,
                sensitive: contextEnvelope.active_window.sensitive,
                frozen: contextEnvelope.pins.frozen,
                stepsCount: contextEnvelope.recent_steps.length,
                onSelectContextLane: () => setBarLane('context'),
              }}
              quotaBadge={{
                label: formatQuotaPillLabel(quotaSnap),
                title: `Quota & Usage: ${quotaSnap.local.requests} req · ${quotaSnap.local.tokens_est} tok · ${quotaSnap.sovereign_pct}% $0`,
                onOpenBackends: () => {
                  setExtensionsTab('backends')
                  toggleExtensions(true)
                },
              }}
              onOpenRadial={() => { setRolodexOpen(false); setRadialOpen((v) => !v); firePulse() }}
              onFocusWindow={(compositeId) => {
                const [kind, ...rest] = compositeId.split(':')
                focusWindowById(rest.join(':'), kind === 'ai' ? 'ai' : 'os')
              }}
              onCloseWindow={(compositeId) => {
                const [kind, ...rest] = compositeId.split(':')
                closeWindowById(rest.join(':'), kind === 'ai' ? 'ai' : 'os')
              }}
              onFlipHorizontal={flipBarHorizontal}
              onSelectLane={(nextLane) => {
                if (nextLane === 'window' && !hasActiveWindow) return
                setBarLane(nextLane)
                firePulse()
              }}
              onFlipVertical={flipBarVertical}
            />
          </div>
        )
      })()}
        {/* 1B3. Overlay Hydra Apps Drawer (triggered from Bento Domain Bar — default CLOSED) */}
        {hydraRailOpen && (
          <>
            <button
              type="button"
              aria-label="Close App Catalog drawer"
              onClick={() => setHydraRailOpen(false)}
              className="pointer-events-auto fixed inset-0 z-[55] bg-black/35 backdrop-blur-[1px]"
            />
            <div className="pointer-events-auto absolute bottom-0 left-0 top-0 z-[56] flex shadow-[18px_0_48px_rgba(0,0,0,0.65)]">
              <HydraDeskRail
                org={hydraOrg}
                themeLabel={(CURATED_THEME_PALETTES.find((p) => p.id === appearance) ?? CURATED_THEME_PALETTES[0]).label}
                activeOsTier={activeOsTier}
                nativeApps={nativeAppsCatalog}
                t1PendingCount={hydraBriefCounts.t1}
                t2PendingCount={hydraBriefCounts.t2}
                activeWindowId={activeWinRef?.id || null}
                onLaunchNativeApp={(app) => {
                  setHydraRailOpen(false)
                  void handleLaunchNativeApp(app, activeOsTier)
                }}
                onOpenBasicWindow={(id) => {
                  setHydraRailOpen(false)
                  openBasicWindow(id)
                }}
                onOpenConnectWorkspace={() => {
                  setHydraRailOpen(false)
                  openConnectWorkspace('aither_stack')
                }}
                onOpenAppStore={() => {
                  setHydraRailOpen(false)
                  setExtensionsTab('apps')
                  toggleExtensions(true)
                }}
                onOpenA2aStudio={(tab) => {
                  setHydraRailOpen(false)
                  setA2aLaunchCmd({ nonce: Date.now(), tab, org: hydraOrg })
                  openBasicWindow('a2a_studio')
                }}
                onOpenOccupyHead={(tab) => {
                  setHydraRailOpen(false)
                  setOccupySaasLaunchCmd({ nonce: Date.now(), tab, org: hydraOrg })
                  openBasicWindow('occupysaas')
                }}
                onOpenBrain={() => {
                  setHydraRailOpen(false)
                  setBrainTab('memory')
                  toggleBrain(true)
                }}
                onSummonAgentUi={(agentId, prompt) => {
                  setHydraRailOpen(false)
                  void summonAgentUiDirectly(agentId, prompt)
                }}
                projects={[
                  ...deployedProjects,
                  ...aiWindows.map((w) => ({
                    id: w.id,
                    slug: w.surfaceId,
                    title: w.title,
                    summary: w.subtitle || w.prompt,
                    htmlSource: w.htmlSource,
                    a2uiSource: w.a2uiSource,
                    status: 'project' as const,
                  })),
                ]}
                onLaunchProject={(proj) => {
                  setHydraRailOpen(false)
                  const existing = aiWindows.find((w) => w.id === proj.id)
                  if (existing) {
                    focusWindowById(existing.id, 'ai')
                  } else if (proj.url) {
                    openBasicWindow('browser', proj.url)
                  } else {
                    void spawnOrUpdateDynamicUi(proj.title, { verb: 'create' })
                  }
                }}
                onPromoteProject={(projId) => {
                  setDeployedProjects((prev) =>
                    prev.map((pr) => (pr.id === projId ? { ...pr, status: 'completed' } : pr)),
                  )
                  const aiMatch = aiWindows.find((w) => w.id === projId)
                  if (aiMatch) {
                    setDeployedProjects((prev) => [
                      {
                        id: aiMatch.id,
                        slug: aiMatch.surfaceId,
                        title: aiMatch.title,
                        summary: aiMatch.subtitle || aiMatch.prompt,
                        htmlSource: aiMatch.htmlSource,
                        a2uiSource: aiMatch.a2uiSource,
                        status: 'completed',
                      },
                      ...prev.filter((x) => x.id !== aiMatch.id),
                    ])
                  }
                  pushDispatch('CATALOG', 'Deployed project to Completed Apps')
                }}
                onInstallSolution={(solId) => {
                  setHydraRailOpen(false)
                  if (solId === 'occupysaas_suite') {
                    setActiveOsTier('uprizeos')
                    setShellMode('hydra')
                    emitParentTierChanged('uprizeos')
                    setOccupySaasLaunchCmd({ nonce: Date.now(), tab: 'suite', org: hydraOrg })
                    openBasicWindow('occupysaas')
                  } else if (solId === 'sovereign_dev') {
                    setActiveOsTier('aitheros')
                    setShellMode('workspace')
                    emitParentTierChanged('aitheros')
                    setA2aLaunchCmd({ nonce: Date.now(), tab: 'a2a', org: hydraOrg })
                    openBasicWindow('a2a_studio')
                  } else {
                    void handleSwitchStage('hearth')
                  }
                }}
                onSwitchToSpatial={() => {
                  setHydraRailOpen(false)
                  void handleSwitchStage('fairies')
                }}
              />
            </div>
          </>
        )}

    </div>
  )
}

export default UprizeOsApp
