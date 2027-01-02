'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   WAYBAR TOP BAR — Aitherium Obsidian DarkGlass Top Bar

   Mirrors the native Hyprland Waybar geometry, hairline glass capsules, and controls:
     LEFT:   [✿ ◈ ▲ UprizeOS ▾ ✦]  [A2A] [Hydra Desk]  Files / Terminal / Browser  [1][2][3][4] +  [Workspace]
     CENTER: Sat 12 Dec  23:22
     RIGHT:  [Dive] [Voice/Audio] [Agents · Compute] [Quota] [Rolodex/Copilot/Radial] [+ Connect] [Setup] [Bell] [UP]
   ═══════════════════════════════════════════════════════════════════════════ */

import { memo, useEffect, useRef, useState } from 'react'
import { registerGestureDismissHandler } from '../../lib/uprize-gestures'
import { getOsEditionSpec } from '../../lib/os-editions'
import {
  Activity,
  Bell,
  Bot,
  ChevronDown,
  Compass,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  Folder,
  Globe,
  Layers,
  LayoutGrid,
  Mic,
  MicOff,
  Plug,
  Plus,
  Server,
  ShieldCheck,
  Sparkles,
  Square,
  Terminal,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react'
import { OFFLINE_AWDIVE_STATUS, type AwdiveLiveStatus } from './awdive-bridge'
import { invokeNativeSpatial, isNativeSpatialDesktop } from './native-bridge'
import {
  disableLocalNodeProbing,
  enableLocalNodeProbing,
  isLoopbackHostname,
  useLocalNodeOptIn,
} from '@/lib/local-node-optin'

export type UprizeWorkspaceId = 1 | 2 | 3 | 4
export type UprizeShellMode = 'hydra' | 'zen' | 'workspace' | 'power'
export type UprizeOsTier = 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'

export interface WaybarOsTierSpec {
  id: UprizeOsTier
  label: string
  shortLabel: string
  glyph: string
  badge: string
  priceBadge: string
  isFreeForever: boolean
  classificationLabel: 'Free Forever' | 'Premium Commercial Upgrade'
  accent: string
  heading: string
  summary: string
}

export const WAYBAR_OS_TIERS: readonly WaybarOsTierSpec[] = [
  {
    id: 'hearth',
    label: 'HearthOS',
    shortLabel: 'Hearth',
    glyph: '✿',
    badge: 'Free',
    priceBadge: 'Free Forever',
    isFreeForever: true,
    classificationLabel: 'Free Forever',
    accent: '#f5a642',
    heading: 'HearthOS · Free Forever',
    summary: 'Hearth · Local AitherSearch · CPU Local AI',
  },
  {
    id: 'aitheros',
    label: 'AitherOS',
    shortLabel: 'Aither',
    glyph: '◈',
    badge: 'Dev',
    priceBadge: '$29/mo · $249',
    isFreeForever: false,
    classificationLabel: 'Premium Commercial Upgrade',
    accent: '#38bdf8',
    heading: 'AitherOS · Developers & Builders',
    summary: 'awcode + awcopilot · AitherShell · MCP Portal',
  },
  {
    id: 'uprizeos',
    label: 'UprizeOS',
    shortLabel: 'Uprize',
    glyph: '▲',
    badge: 'Business',
    priceBadge: '$99/mo · $999',
    isFreeForever: false,
    classificationLabel: 'Premium Commercial Upgrade',
    accent: '#34d399',
    heading: 'UprizeOS · Business & Enterprise OS',
    summary: '10-Headed Hydra · Unlimited Seats/Node · Server Manager',
  },
  {
    id: 'fairies',
    label: 'FAIRIES',
    shortLabel: 'Fairies',
    glyph: '✦',
    badge: 'Cluster',
    priceBadge: '$499/mo · $2,999',
    isFreeForever: false,
    classificationLabel: 'Premium Commercial Upgrade',
    accent: '#e8b04a',
    heading: 'FAIRIES · Spatial Cluster OS',
    summary: 'NeuralNet · Planet Earth · GPU Fabric · Enterprise',
  },
]

export function getWaybarOsTierSpec(tier: UprizeOsTier): WaybarOsTierSpec {
  return WAYBAR_OS_TIERS.find((t) => t.id === tier) ?? WAYBAR_OS_TIERS[2]
}

export interface WaybarWindowTab {
  id: string
  title: string
  kind: 'os' | 'ai'
  focused: boolean
  minimized: boolean
}

export interface WaybarPulseStatus {
  painLevel: string
  activePain: number
  cpuPercent?: number
  servicesOnline?: number
  servicesTotal?: number
  live?: boolean
}

export interface WaybarTopBarProps {
  accentHex: string
  workspace: UprizeWorkspaceId
  shellMode: UprizeShellMode
  dateTimeText: string
  openWindows: readonly WaybarWindowTab[]
  voiceListening: boolean
  voiceTranscript: string
  ttsEnabled: boolean
  fieldOnly: boolean
  activeAgentsCount: number
  totalBeadsCount: number
  computePct: number
  taskCount: number
  densityLabel: string
  fps: number
  sceneName: string
  rolodexOpen: boolean
  radialOpen: boolean
  copilotOpen: boolean
  onSelectWorkspace: (ws: UprizeWorkspaceId) => void
  onSpawnDynamicApp: () => void
  onSelectShellMode: (mode: UprizeShellMode) => void
  onOpenFiles: () => void
  onOpenTerminal: () => void
  onOpenBrowser: () => void
  onOpenSettings: () => void
  onFocusWindow: (id: string, kind: 'os' | 'ai') => void
  onToggleVoice: () => void
  onToggleTts: () => void
  onToggleFieldOnly: () => void
  onToggleRolodex: () => void
  onToggleRadial: () => void
  onToggleCopilot: () => void
  onOpenTaskDrawer: () => void
  onOpenOnboarding: (tab?: 'tour' | 'download' | 'occupysaas' | 'controls') => void
  onCycleDensity: () => void
  onCycleScene: () => void
  onShowDesktop: () => void
  awdiveStatus?: AwdiveLiveStatus
  onAwdiveToggle?: () => void
  onAwdiveGuide?: (goal?: string) => void
  onAwdiveVoice?: () => void
  onAwdiveStop?: () => void
  onAwdiveRun?: (goal: string, mode?: 'drive' | 'guide') => void
  onAwdiveTogglePrivacy?: () => void
  onAwdiveRefresh?: () => void
  quotaLabel?: string
  quotaTitle?: string
  onOpenBackends?: () => void
  onOpenServerManager?: () => void
  onOpenServerOobe?: () => void
  onOpenA2aStudio?: () => void
  onOpenConnectWorkspace?: () => void
  onOpenEditions?: (focusTier?: UprizeOsTier) => void
  activeOsTier?: UprizeOsTier
  onSelectOsTier?: (tier: UprizeOsTier) => void
  pulseStatus?: WaybarPulseStatus
}

const WORKSPACES: readonly { id: UprizeWorkspaceId; title: string }[] = [
  { id: 1, title: 'Workspace 1 — Swarm Desktop & Radial' },
  { id: 2, title: 'Workspace 2 — Live Agents Working (BeadSpace)' },
  { id: 3, title: 'Workspace 3 — Planet Earth 3D Globe' },
  { id: 4, title: 'Workspace 4 — Dynamic AI Apps (A2UI / MCP-to-UI)' },
]

const NATIVE_SUITE_ITEMS = [
  { id: 'aitherone', label: 'AitherOne Suite', tag: 'Office' },
  { id: 'awdesk', label: 'Aither Desk', tag: 'Companion' },
  { id: 'decisions', label: 'Decision Cards', tag: 'Inbox' },
  { id: 'aithermail', label: 'AitherMail', tag: 'Mail' },
  { id: 'aitherbrowser', label: 'AitherBrowser', tag: 'Browser' },
  { id: 'nexus', label: 'Aither Nexus', tag: 'Docs' },
  { id: 'awsh', label: 'AitherShell', tag: 'Shell' },
  { id: 'awnode', label: 'Aither Node Stack', tag: 'Mesh' },
  { id: 'strata', label: 'AitherStrata Files', tag: 'Files' },
  { id: 'care', label: 'System Care & Calm', tag: 'Care' },
  { id: 'swarm', label: 'Swarm Board', tag: 'Swarm' },
] as const

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/75'

const BAR_TRANSITION =
  'transition-[color,background-color,border-color,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none'

const POPOVER_SURFACE_STYLE = {
  background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 96%, transparent)',
  borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 24px 64px rgba(0, 0, 0, 0.80)',
  contain: 'layout paint',
} as const

function WaybarTopBarImpl({
  accentHex,
  workspace,
  shellMode,
  dateTimeText,
  openWindows,
  voiceListening,
  voiceTranscript,
  ttsEnabled,
  fieldOnly,
  activeAgentsCount,
  totalBeadsCount,
  computePct,
  taskCount,
  densityLabel,
  fps,
  sceneName,
  rolodexOpen,
  radialOpen,
  copilotOpen,
  onSelectWorkspace,
  onSpawnDynamicApp,
  onSelectShellMode,
  onOpenFiles,
  onOpenTerminal,
  onOpenBrowser,
  onOpenSettings,
  onFocusWindow,
  onToggleVoice,
  onToggleTts,
  onToggleFieldOnly,
  onToggleRolodex,
  onToggleRadial,
  onToggleCopilot,
  onOpenTaskDrawer,
  onOpenOnboarding,
  onCycleDensity,
  onCycleScene,
  onShowDesktop,
  awdiveStatus = OFFLINE_AWDIVE_STATUS,
  onAwdiveToggle,
  onAwdiveGuide,
  onAwdiveVoice,
  onAwdiveStop,
  onAwdiveRun,
  onAwdiveTogglePrivacy,
  onAwdiveRefresh,
  quotaLabel,
  quotaTitle,
  onOpenBackends,
  onOpenServerManager,
  onOpenServerOobe,
  onOpenA2aStudio,
  onOpenConnectWorkspace,
  onOpenEditions,
  activeOsTier = 'uprizeos',
  onSelectOsTier,
  pulseStatus,
}: WaybarTopBarProps) {
  const [sysOpen, setSysOpen] = useState(false)
  const [modeOpen, setModeOpen] = useState(false)
  const [diveOpen, setDiveOpen] = useState(false)
  const [diveGoal, setDiveGoal] = useState('')
  const [diveHintMsg, setDiveHintMsg] = useState('')
  const localProbingEnabled = useLocalNodeOptIn()
  const headerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!sysOpen && !modeOpen && !diveOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSysOpen(false)
        setModeOpen(false)
        setDiveOpen(false)
      }
    }
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setSysOpen(false)
        setModeOpen(false)
        setDiveOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    const unregisterGesture = registerGestureDismissHandler('waybar:popover', 95, () => {
      setSysOpen(false)
      setModeOpen(false)
      setDiveOpen(false)
      return true
    })
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
      unregisterGesture()
    }
  }, [sysOpen, modeOpen, diveOpen])

  const closeAllMenus = () => {
    setSysOpen(false)
    setModeOpen(false)
    setDiveOpen(false)
  }

  const handleSelectTier = (tier: UprizeOsTier) => {
    closeAllMenus()
    if (onSelectOsTier) {
      onSelectOsTier(tier)
      return
    }
    // Seamless fallback when hosted inside UprizeOsApp without explicit callback
    if (typeof document !== 'undefined') {
      const stageBtn = document.querySelector<HTMLButtonElement>(
        `[data-uprize-stage-btn="${tier}"]`,
      )
      stageBtn?.click()
    }
  }

  const activeTierSpec = getWaybarOsTierSpec(activeOsTier)
  const modeLabel =
    shellMode === 'hydra'
      ? 'Hydra Desk'
      : shellMode === 'zen'
        ? 'Zen'
        : shellMode === 'power'
          ? 'Power'
          : 'Workspace'

  return (
    <header
      ref={headerRef}
      data-os-hit=""
      data-waybar-tier={activeOsTier}
      style={{
        background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 92%, transparent)',
        borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))',
        color: 'var(--dg-fg, #f1f5f9)',
        boxShadow: 'inset 0 -1px 0 rgba(255, 255, 255, 0.03), 0 4px 20px rgba(0, 0, 0, 0.30)',
        contain: 'layout style',
      }}
      className="fixed inset-x-0 top-0 z-[50] flex h-[34px] items-center justify-between gap-2 border-b px-2.5 font-sans text-[11px] backdrop-blur-md lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
    >
      {/* ── LEFT WAYBAR CLUSTER ── */}
      <div className="flex min-w-0 items-center gap-1 2xl:gap-1.5">
        {/* 4-Tier OS Switcher Pill + System Menu Trigger */}
        <div className="relative shrink-0">
          <div
            data-waybar-os-tier-switcher="true"
            role="group"
            aria-label="OS Tier Switcher"
            className="flex h-[24px] shrink-0 items-center gap-0.5 rounded-[8px] border border-white/[0.09] bg-white/[0.025] p-[2px] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
          >
            {WAYBAR_OS_TIERS.map((tier) => {
              const isActive = tier.id === activeOsTier
              return (
                <button
                  key={tier.id}
                  type="button"
                  data-waybar-tier-btn={tier.id}
                  aria-current={isActive ? 'true' : undefined}
                  aria-expanded={isActive ? sysOpen : undefined}
                  aria-haspopup={isActive ? 'menu' : undefined}
                  onClick={() => {
                    if (isActive) {
                      setModeOpen(false)
                      setDiveOpen(false)
                      setSysOpen((v) => !v)
                    } else {
                      handleSelectTier(tier.id)
                    }
                  }}
                  title={
                    isActive
                      ? `${tier.heading} (${tier.priceBadge}) — Click for System Menu`
                      : `Switch to ${tier.label} (${tier.classificationLabel} · ${tier.priceBadge}) — ${tier.summary}`
                  }
                  className={`relative flex h-[20px] shrink-0 items-center justify-center whitespace-nowrap rounded-[6px] ${BAR_TRANSITION} active:scale-[0.97] ${FOCUS_RING} ${
                    isActive
                      ? 'gap-1 border border-white/[0.14] bg-white/[0.09] px-2 text-[11px] font-semibold tracking-[-0.015em] text-[#f1f5f9] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                      : 'w-[22px] border border-transparent text-[#94a3b8] hover:border-white/[0.08] hover:bg-white/[0.06] hover:text-[#f1f5f9]'
                  }`}
                >
                  <span style={{ color: isActive ? tier.accent : undefined }}>{tier.glyph}</span>
                  {isActive && (
                    <>
                      <span>{tier.label}</span>
                      <ChevronDown
                        className={`h-2.5 w-2.5 text-[#94a3b8] transition-transform duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                          sysOpen ? 'rotate-180 text-[#f1f5f9]' : ''
                        }`}
                        strokeWidth={1.8}
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-2 -bottom-px h-[1.5px] rounded-full"
                        style={{ backgroundColor: tier.accent }}
                      />
                    </>
                  )}
                </button>
              )
            })}
          </div>

          {sysOpen && (
            <div
              role="menu"
              aria-label="System Menu"
              style={POPOVER_SURFACE_STYLE}
              className="absolute left-0 top-[30px] z-[65] w-64 rounded-[12px] border p-1.5 backdrop-blur-md"
            >
              {/* Active OS Tier Header & Quick 4-Tier Switcher */}
              <div className="px-2 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.10em] text-[#94a3b8]">
                    {activeTierSpec.heading}
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] text-[#7b8ba1]">
                  {activeTierSpec.summary}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {WAYBAR_OS_TIERS.map((tier) => {
                    const selected = tier.id === activeOsTier
                    const edSpec = getOsEditionSpec(tier.id)
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={selected}
                        data-waybar-menu-tier={tier.id}
                        onClick={() => handleSelectTier(tier.id)}
                        className={`flex flex-col gap-0.5 rounded-[8px] border px-2 py-1.5 text-left ${BAR_TRANSITION} ${FOCUS_RING} ${
                          selected
                            ? 'border-white/[0.16] bg-white/[0.09] text-[#f1f5f9]'
                            : 'border-white/[0.06] bg-white/[0.02] text-[#94a3b8] hover:border-white/[0.14] hover:bg-white/[0.05] hover:text-[#f1f5f9]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-[10.5px] font-medium">
                          <span style={{ color: tier.accent }}>{tier.glyph}</span>
                          <span className="truncate">{tier.label}</span>
                        </div>
                        <span
                          className={`truncate font-mono text-[8.5px] ${
                            edSpec.pricing.free_forever ? 'text-[#34d399]' : 'text-[#94a3b8]'
                          }`}
                        >
                          {tier.priceBadge}
                        </span>
                      </button>
                    )
                  })}
                </div>
                {onOpenEditions && (
                  <button
                    type="button"
                    role="menuitem"
                    data-waybar-open-editions="true"
                    onClick={() => {
                      setSysOpen(false)
                      onOpenEditions(activeOsTier)
                    }}
                    className={`mt-2 flex w-full items-center justify-between rounded-[8px] border border-amber-400/30 bg-amber-500/[0.09] px-2.5 py-1.5 text-left text-[10.5px] font-medium text-amber-100 ${BAR_TRANSITION} hover:border-amber-400/50 hover:bg-amber-500/[0.16] ${FOCUS_RING}`}
                  >
                    <span>Compare Editions &amp; Licensing</span>
                    <span className="font-mono text-[9px] text-amber-300">Pricing</span>
                  </button>
                )}
              </div>

              <div className="my-1 h-px bg-white/[0.07]" />

              {/* Workspace & AI Actions */}
              <div className="space-y-0.5">
                {onOpenServerManager && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSysOpen(false)
                      onOpenServerManager()
                    }}
                    className={`flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[11px] font-medium text-[#f1f5f9] ${BAR_TRANSITION} hover:bg-white/[0.07] ${FOCUS_RING}`}
                  >
                    <span className="flex items-center gap-2">
                      <Server className="h-3.5 w-3.5 text-[#38bdf8]" strokeWidth={1.6} />
                      <span>Server Manager</span>
                    </span>
                    <span className="font-mono text-[9px] text-[#7b8ba1]">Roles</span>
                  </button>
                )}
                {onOpenA2aStudio && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSysOpen(false)
                      onOpenA2aStudio()
                    }}
                    className={`flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[11px] font-medium text-[#f1f5f9] ${BAR_TRANSITION} hover:bg-white/[0.07] ${FOCUS_RING}`}
                  >
                    <span className="flex items-center gap-2">
                      <Bot className="h-3.5 w-3.5 text-[#38bdf8]" strokeWidth={1.6} />
                      <span>A2A · MCP Studio</span>
                    </span>
                    <span className="font-mono text-[9px] text-[#7b8ba1]">Hydra</span>
                  </button>
                )}
                {onOpenConnectWorkspace && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSysOpen(false)
                      onOpenConnectWorkspace()
                    }}
                    className={`flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[11px] font-medium text-[#f1f5f9] ${BAR_TRANSITION} hover:bg-white/[0.07] ${FOCUS_RING}`}
                  >
                    <span className="flex items-center gap-2">
                      <Plug className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                      <span>Connect · Agents &amp; MCP</span>
                    </span>
                    <span className="font-mono text-[9px] text-[#38bdf8]">+ Connect</span>
                  </button>
                )}
                {onOpenServerOobe && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSysOpen(false)
                      onOpenServerOobe()
                    }}
                    className={`flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[11px] text-slate-200 ${BAR_TRANSITION} hover:bg-white/[0.07] ${FOCUS_RING}`}
                  >
                    <span>Server Setup Wizard</span>
                    <span className="font-mono text-[9px] text-[#7b8ba1]">4-Step</span>
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSysOpen(false)
                    onSpawnDynamicApp()
                  }}
                  className={`flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[11px] text-sky-200 ${BAR_TRANSITION} hover:bg-[#38bdf8]/12 ${FOCUS_RING}`}
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-[#38bdf8]" strokeWidth={1.6} />
                    <span>Generate AI App</span>
                  </span>
                  <kbd className="rounded-[6px] border border-white/[0.08] bg-white/[0.04] px-1.5 py-px font-mono text-[9px] text-[#94a3b8]">
                    /
                  </kbd>
                </button>
              </div>

              <div className="my-1 h-px bg-white/[0.07]" />

              {/* Canvas & View Controls */}
              <div className="space-y-0.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSysOpen(false)
                    onCycleDensity()
                  }}
                  className={`flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[11px] text-slate-200 ${BAR_TRANSITION} hover:bg-white/[0.06] ${FOCUS_RING}`}
                >
                  <span>Swarm Particles</span>
                  <span className="font-mono text-[10px] tabular-nums" style={{ color: accentHex }}>
                    {densityLabel}
                    {fps > 0 ? ` · ${fps}fps` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSysOpen(false)
                    onCycleScene()
                  }}
                  className={`flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[11px] text-slate-200 ${BAR_TRANSITION} hover:bg-white/[0.06] ${FOCUS_RING}`}
                >
                  <span>Swarm Geometry</span>
                  <span className="font-mono text-[10px] text-[#94a3b8]">{sceneName}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSysOpen(false)
                    onShowDesktop()
                  }}
                  className={`flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[11px] text-slate-200 ${BAR_TRANSITION} hover:bg-white/[0.06] ${FOCUS_RING}`}
                >
                  <span>Show Desktop</span>
                  <kbd className="rounded-[6px] border border-white/[0.08] bg-white/[0.04] px-1.5 py-px font-mono text-[9px] text-[#94a3b8]">
                    Alt+D
                  </kbd>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSysOpen(false)
                    onOpenOnboarding('tour')
                  }}
                  className={`flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[11px] text-sky-200 ${BAR_TRANSITION} hover:bg-[#38bdf8]/12 ${FOCUS_RING}`}
                >
                  <span>Orientation &amp; Download</span>
                  <kbd className="rounded-[6px] border border-white/[0.08] bg-white/[0.04] px-1.5 py-px font-mono text-[9px] text-[#94a3b8]">
                    Alt+O
                  </kbd>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSysOpen(false)
                    onOpenOnboarding('occupysaas')
                  }}
                  className={`flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[11px] text-amber-200 ${BAR_TRANSITION} hover:bg-[#f5a642]/12 ${FOCUS_RING}`}
                >
                  <span>Connect OccupySaaS</span>
                  <span className="font-mono text-[9px] text-[#94a3b8]">Suite</span>
                </button>
              </div>

              <div className="my-1 h-px bg-white/[0.07]" />

              {isNativeSpatialDesktop() && (
                <>
                  <div className="px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-[#7b8ba1]">
                    Native Host Suite
                  </div>
                  <div className="max-h-44 space-y-0.5 overflow-y-auto">
                    {NATIVE_SUITE_ITEMS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSysOpen(false)
                          invokeNativeSpatial('app.open', { app: item.id })
                        }}
                        className={`flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[11px] text-slate-200 ${BAR_TRANSITION} hover:bg-white/[0.06] hover:text-[#f1f5f9] ${FOCUS_RING}`}
                      >
                        <span>{item.label}</span>
                        <span className="font-mono text-[9px] text-[#7b8ba1]">{item.tag}</span>
                      </button>
                    ))}
                  </div>
                  <div className="my-1 h-px bg-white/[0.07]" />
                </>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSysOpen(false)
                  onOpenSettings()
                }}
                className={`flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-left text-[11px] text-slate-200 ${BAR_TRANSITION} hover:bg-white/[0.06] hover:text-[#f1f5f9] ${FOCUS_RING}`}
              >
                <span>System Settings</span>
                <span className="font-mono text-[9px] text-[#7b8ba1]">Window</span>
              </button>
            </div>
          )}
        </div>

        {/* Waybar Quick OS Launchers (calibrated so 1280px stays serene & zero-wrap) */}
        <div className="hidden shrink-0 items-center gap-0.5 sm:flex">
          {onOpenServerManager && (
            <button
              type="button"
              data-waybar-server-manager="true"
              onClick={onOpenServerManager}
              title="UprizeOS Server Manager — Roles, Business Solutions, Blueprints & Ingress"
              className={`mr-0.5 hidden h-[24px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[6px] border border-white/[0.08] bg-white/[0.025] px-2 text-[10.5px] font-medium text-slate-200 ${BAR_TRANSITION} hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-[#f1f5f9] active:scale-[0.97] ${FOCUS_RING} 2xl:flex`}
            >
              <Server className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              <span>Server</span>
            </button>
          )}
          {onOpenA2aStudio && (
            <button
              type="button"
              data-waybar-a2a-studio="true"
              onClick={onOpenA2aStudio}
              aria-label="A2A · MCP Studio"
              title="A2A · MCP-to-UI Studio · 10-Headed Occupy Hydra & Morning Brief"
              className={`mr-0.5 hidden h-[24px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[6px] border border-white/[0.08] bg-white/[0.025] px-1.5 text-[10.5px] font-medium text-slate-200 ${BAR_TRANSITION} hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-[#f1f5f9] active:scale-[0.97] ${FOCUS_RING} lg:flex 2xl:px-2`}
            >
              <Bot className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              <span className="hidden 2xl:inline">A2A · MCP</span>
            </button>
          )}
          <button
            type="button"
            data-waybar-hydra-desk-toggle="true"
            aria-pressed={shellMode === 'hydra'}
            onClick={() => onSelectShellMode(shellMode === 'hydra' ? 'workspace' : 'hydra')}
            title={
              shellMode === 'hydra'
                ? 'Active: Hydra Desk — Business 10-Headed Mode (Click to switch to Spatial Workspace)'
                : 'Switch to Hydra Desk — Calm Obsidian 10-Headed Business Mode'
            }
            className={`mr-0.5 hidden h-[24px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] border px-2 text-[10.5px] font-medium ${BAR_TRANSITION} active:scale-[0.97] ${FOCUS_RING} ${
              activeOsTier === 'fairies' ? '2xl:flex' : 'lg:flex'
            } ${
              shellMode === 'hydra'
                ? 'border-white/[0.16] bg-white/[0.09] text-[#f1f5f9] shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]'
                : 'border-white/[0.08] bg-white/[0.02] text-[#94a3b8] hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-[#f1f5f9]'
            }`}
          >
            {shellMode === 'hydra' && (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34d399]"
              />
            )}
            <span>Hydra Desk</span>
            {shellMode === 'hydra' && (
              <span className="hidden font-mono text-[9.5px] text-[#7b8ba1] 2xl:inline">↔ Spatial</span>
            )}
          </button>

          <div
            className={`shrink-0 items-center gap-0.5 ${
              activeOsTier === 'fairies' ? 'hidden 2xl:flex' : 'hidden xl:flex'
            }`}
          >
            <button
              type="button"
              onClick={onOpenFiles}
              aria-label="Open Files (Alt+E)"
              title="Files (Alt+E)"
              className={`flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-[6px] text-[#94a3b8] ${BAR_TRANSITION} hover:bg-white/[0.07] hover:text-[#f1f5f9] active:scale-[0.95] ${FOCUS_RING}`}
            >
              <Folder className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={onOpenTerminal}
              aria-label="Open Terminal"
              title="Terminal"
              className={`flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-[6px] text-[#94a3b8] ${BAR_TRANSITION} hover:bg-white/[0.07] hover:text-[#f1f5f9] active:scale-[0.95] ${FOCUS_RING}`}
            >
              <Terminal className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={onOpenBrowser}
              aria-label="Open Browser"
              title="Browser"
              className={`flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-[6px] text-[#94a3b8] ${BAR_TRANSITION} hover:bg-white/[0.07] hover:text-[#f1f5f9] active:scale-[0.95] ${FOCUS_RING}`}
            >
              <Globe className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Waybar Numbered Workspaces: 1 [2] 3 4 + */}
        <div
          role="group"
          aria-label="Workspaces"
          className="hidden shrink-0 items-center gap-0.5 pl-0.5 lg:flex"
        >
          {WORKSPACES.map((ws) => {
            const active = ws.id === workspace
            const wsTitle =
              ws.id === 4 && activeOsTier === 'fairies'
                ? 'Workspace 4 — AitherNet Universe, L0–L12 NeuralNet & AitherPulse'
                : ws.title
            return (
              <button
                key={ws.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectWorkspace(ws.id)}
                title={wsTitle}
                className={`relative flex h-[24px] w-[22px] shrink-0 items-center justify-center rounded-[6px] font-mono text-[11px] font-semibold tabular-nums ${BAR_TRANSITION} active:scale-[0.95] ${FOCUS_RING} ${
                  active
                    ? 'bg-white/[0.10] text-[#f1f5f9] shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]'
                    : 'text-[#94a3b8] hover:bg-white/[0.06] hover:text-[#f1f5f9]'
                }`}
              >
                <span>{ws.id}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1 bottom-0 h-[2px] rounded-full"
                    style={{ backgroundColor: accentHex }}
                  />
                )}
              </button>
            )
          })}
          <button
            type="button"
            onClick={onSpawnDynamicApp}
            aria-label="Generate new Dynamic AI App"
            title="Generate new Dynamic AI App (+)"
            className={`flex h-[24px] w-[22px] shrink-0 items-center justify-center rounded-[6px] text-[#94a3b8] ${BAR_TRANSITION} hover:bg-white/[0.07] hover:text-[#38bdf8] active:scale-[0.95] ${FOCUS_RING}`}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* FAIRIES NeuralNet + Live AitherPulse Vital Pill (visible down to md) */}
        {activeOsTier === 'fairies' && (() => {
          const activePain = pulseStatus?.activePain ?? 0
          const painLevel = (pulseStatus?.painLevel || 'none').toLowerCase()
          const isCritical = painLevel === 'high' || painLevel === 'critical'
          const isWarn =
            !isCritical &&
            (activePain > 0 ||
              painLevel === 'elevated' ||
              painLevel === 'moderate' ||
              painLevel === 'low')
          const dotClass = isCritical
            ? 'bg-[#f87171] shadow-[0_0_6px_rgba(248,113,113,0.85)]'
            : isWarn
              ? 'bg-[#f5a642] shadow-[0_0_6px_rgba(245,166,66,0.80)]'
              : 'bg-[#34d399] shadow-[0_0_6px_rgba(52,211,153,0.75)]'
          const pillTone = isCritical
            ? 'border-[#f87171]/45 bg-[#f87171]/15 text-red-200 hover:border-[#f87171]/65'
            : isWarn
              ? 'border-[#f5a642]/45 bg-[#f5a642]/15 text-amber-200 hover:border-[#f5a642]/65'
              : workspace === 4
                ? 'border-[#38bdf8]/45 bg-[#38bdf8]/16 text-sky-200'
                : 'border-white/[0.08] bg-white/[0.025] text-slate-200 hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-[#f1f5f9]'
          const pulseSummary =
            activePain > 0
              ? `Pulse ${activePain} ${activePain === 1 ? 'alert' : 'alerts'}`
              : 'Pulse calm'
          const pulseMetric =
            typeof pulseStatus?.servicesOnline === 'number' &&
            typeof pulseStatus?.servicesTotal === 'number' &&
            pulseStatus.servicesTotal > 0
              ? ` · ${pulseStatus.servicesOnline}/${pulseStatus.servicesTotal}`
              : typeof pulseStatus?.cpuPercent === 'number'
                ? ` · ${pulseStatus.cpuPercent}%`
                : ''
          const pulseTitle = `AitherPulse: ${
            activePain > 0 ? `${activePain} active alert (${painLevel})` : 'healthy / calm'
          }${pulseMetric} — click to open FAIRIES NeuralNet`
          return (
            <div className="hidden shrink-0 items-center gap-1 md:inline-flex">
              <button
                type="button"
                data-waybar-neuralnet="true"
                onClick={() => onSelectWorkspace(4)}
                title="Open Full-Platform AitherNet Universe, L0–L12 NeuralNet & AitherPulse"
                className={`hidden h-[24px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] border px-2 font-mono text-[10px] font-medium ${BAR_TRANSITION} active:scale-[0.97] ${FOCUS_RING} md:inline-flex ${
                  workspace === 4
                    ? 'border-[#38bdf8]/45 bg-[#38bdf8]/18 text-sky-200'
                    : 'border-white/[0.08] bg-white/[0.025] text-slate-200 hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-[#f1f5f9]'
                }`}
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#38bdf8]" />
                <span>NeuralNet</span>
              </button>
              <button
                type="button"
                data-waybar-pulse-pill="true"
                data-pulse-state={isCritical ? 'critical' : isWarn ? 'warn' : 'healthy'}
                onClick={() => onSelectWorkspace(4)}
                title={pulseTitle}
                aria-label={pulseTitle}
                className={`hidden h-[24px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[6px] border px-2 font-mono text-[10px] font-medium tabular-nums ${BAR_TRANSITION} active:scale-[0.97] ${FOCUS_RING} md:inline-flex ${pillTone}`}
              >
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
                <Activity className="h-3 w-3 shrink-0 text-[#38bdf8]" strokeWidth={1.7} />
                <span>{pulseSummary}</span>
                {pulseMetric && (
                  <span className="hidden text-[#94a3b8] 2xl:inline">{pulseMetric}</span>
                )}
              </button>
            </div>
          )
        })()}

        {/* Workspace Profile Pill (`[⊞ Workspace ▾]`) — hidden below 2xl so it never crowds the centered clock */}
        <div className="relative hidden shrink-0 2xl:block">
          <button
            type="button"
            aria-expanded={modeOpen}
            aria-haspopup="menu"
            onClick={() => {
              setSysOpen(false)
              setDiveOpen(false)
              setModeOpen((v) => !v)
            }}
            className={`flex h-[24px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-white/[0.09] bg-white/[0.025] px-2 text-[11px] text-slate-200 ${BAR_TRANSITION} hover:border-white/[0.18] hover:bg-white/[0.06] hover:text-[#f1f5f9] ${FOCUS_RING}`}
            title="Switch Hydra Desk / Workspace / Zen / Power Mode"
          >
            <LayoutGrid className="h-3 w-3 text-[#94a3b8]" />
            <span>{modeLabel}</span>
            <ChevronDown
              className={`h-2.5 w-2.5 text-[#7b8ba1] transition-transform duration-[180ms] motion-reduce:transition-none ${
                modeOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          {modeOpen && (
            <div
              role="menu"
              aria-label="Shell mode"
              style={POPOVER_SURFACE_STYLE}
              className="absolute left-0 top-[30px] z-[65] w-52 rounded-[12px] border p-1 backdrop-blur-md"
            >
              {(['hydra', 'workspace', 'zen', 'power'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="menuitemradio"
                  aria-checked={m === shellMode}
                  onClick={() => {
                    onSelectShellMode(m)
                    setModeOpen(false)
                  }}
                  className={`flex w-full items-center justify-between rounded-[8px] px-2.5 py-1.5 text-left text-[11px] ${BAR_TRANSITION} ${FOCUS_RING} ${
                    m === shellMode
                      ? 'bg-white/[0.10] font-semibold text-[#f1f5f9]'
                      : 'text-slate-300 hover:bg-white/[0.06] hover:text-[#f1f5f9]'
                  }`}
                >
                  <span className={m === 'hydra' ? 'font-semibold text-[#34d399]' : 'capitalize'}>
                    {m === 'hydra' ? 'Hydra Desk' : m}
                  </span>
                  <span className="font-mono text-[9.5px] text-[#7b8ba1]">
                    {m === 'hydra'
                      ? 'Business'
                      : m === 'zen'
                        ? 'Calm'
                        : m === 'power'
                          ? 'Dense'
                          : 'Spatial'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Waybar Open Window Tabs Strip — constrained inside left grid track so clock never collides */}
        {openWindows.length > 0 && shellMode !== 'hydra' && (
          <div className="hidden min-w-0 flex-1 items-center gap-1 overflow-hidden pl-1 2xl:flex">
            {openWindows.slice(0, 3).map((w) => (
              <button
                key={`${w.kind}_${w.id}`}
                type="button"
                onClick={() => onFocusWindow(w.id, w.kind)}
                title={w.title}
                className={`flex h-[22px] max-w-[118px] items-center gap-1 rounded-[6px] px-1.5 text-[10px] ${BAR_TRANSITION} ${FOCUS_RING} ${
                  w.focused && !w.minimized
                    ? 'bg-white/[0.10] text-[#f1f5f9]'
                    : w.minimized
                      ? 'text-[#7b8ba1] hover:bg-white/[0.04] hover:text-slate-200'
                      : 'text-slate-300 hover:bg-white/[0.06] hover:text-[#f1f5f9]'
                }`}
              >
                <span
                  className="text-[9px]"
                  style={{ color: w.kind === 'ai' ? accentHex : '#94A3B8' }}
                >
                  {w.kind === 'ai' ? '✦' : '•'}
                </span>
                <span className="truncate">{w.title}</span>
              </button>
            ))}
            {openWindows.length > 3 && (
              <span className="font-mono text-[10px] tabular-nums text-[#7b8ba1]">
                +{openWindows.length - 3}
              </span>
            )}
          </div>
        )}
      </div>

      {/* ── CENTER WAYBAR CLOCK (tabular-nums + live Voice preview) ── */}
      <div className="pointer-events-none hidden shrink-0 items-center justify-self-center gap-2 whitespace-nowrap px-1 lg:flex">
        {voiceListening ? (
          <span className="flex items-center gap-1.5 rounded-full border border-[#38bdf8]/45 bg-[#38bdf8]/15 px-3 py-0.5 text-[10px] font-semibold text-sky-200">
            <span className="h-1.5 w-1.5 rounded-full bg-[#38bdf8] animate-ping motion-reduce:animate-none" />
            <span className="max-w-[260px] truncate">
              {voiceTranscript || 'Listening — speak any command or app to generate...'}
            </span>
          </span>
        ) : (
          <span className="font-mono text-[11px] font-medium tracking-[0.02em] tabular-nums text-[#e2e8f0]">
            {dateTimeText || activeTierSpec.label}
          </span>
        )}
      </div>

      {/* ── RIGHT WAYBAR GROUPED STATUS CAPSULES ── */}
      <div className="flex shrink-0 items-center justify-self-end gap-1 2xl:gap-1.5">
        {/* Capsule 0: Shared Aither Screen Agent (Dive) */}
        <div className="relative hidden shrink-0 lg:block">
          <button
            type="button"
            data-awdive-pill=""
            aria-expanded={diveOpen}
            aria-haspopup="dialog"
            onClick={() => {
              setSysOpen(false)
              setModeOpen(false)
              const next = !diveOpen
              setDiveOpen(next)
              if (next && localProbingEnabled) onAwdiveRefresh?.()
            }}
            title={
              awdiveStatus.online
                ? `Aither Screen Agent · ${awdiveStatus.osBrand} (${awdiveStatus.active ? (awdiveStatus.mode === 'guide' ? 'Guiding' : 'Driving') : 'Ready'}) · Ctrl+Space`
                : 'Aither Screen Agent (Ctrl+Space) — Drive, guide, or connect local assistant'
            }
            className={`flex h-[24px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[6px] border px-2 text-[10px] font-semibold tabular-nums ${BAR_TRANSITION} active:scale-[0.97] ${FOCUS_RING} ${
              awdiveStatus.pausedTakeover
                ? 'border-[#f5a642]/55 bg-[#f5a642]/18 text-amber-200'
                : awdiveStatus.active
                  ? 'border-[#38bdf8]/60 bg-[#38bdf8]/18 text-sky-200'
                  : awdiveStatus.online
                    ? 'border-[#38bdf8]/35 bg-[#38bdf8]/10 text-[#f1f5f9] hover:border-[#38bdf8]/55'
                    : 'border-white/[0.08] bg-white/[0.025] text-[#94a3b8] hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-[#f1f5f9]'
            }`}
          >
            <Crosshair
              className={`h-3 w-3 shrink-0 ${
                awdiveStatus.active
                  ? 'animate-pulse text-[#38bdf8] motion-reduce:animate-none'
                  : awdiveStatus.online
                    ? 'text-[#38bdf8]'
                    : 'text-[#94a3b8]'
              }`}
              strokeWidth={1.7}
            />
            <span>
              {awdiveStatus.pausedTakeover
                ? 'Paused'
                : awdiveStatus.active && awdiveStatus.mode === 'guide'
                  ? `Guide${awdiveStatus.step ? ` · ${awdiveStatus.step}` : ''}`
                  : awdiveStatus.active
                    ? `Dive${awdiveStatus.step ? ` · ${awdiveStatus.step}` : ''}`
                    : 'Dive'}
            </span>
          </button>

          {diveOpen && (
            <div
              data-os-hit=""
              role="dialog"
              aria-label="Aither Screen Agent"
              style={POPOVER_SURFACE_STYLE}
              className="absolute right-0 top-[30px] z-[75] w-72 rounded-[12px] border p-2.5 backdrop-blur-md"
            >
              <div className="mb-2 flex items-center justify-between border-b border-white/[0.08] pb-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      awdiveStatus.online
                        ? awdiveStatus.active
                          ? 'animate-ping bg-[#38bdf8] motion-reduce:animate-none'
                          : 'bg-[#34d399]'
                        : 'bg-[#7b8ba1]'
                    }`}
                  />
                  <span className="text-[11px] font-semibold tracking-wide text-[#f1f5f9]">
                    Aither Screen Agent
                  </span>
                </div>
                <span className="rounded-[6px] border border-white/[0.09] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9px] text-[#94a3b8]">
                  {awdiveStatus.online ? `Ready · ${awdiveStatus.osBrand}` : 'Offline'}
                </span>
              </div>

              {awdiveStatus.online ? (
                <>
                  <div className="mb-2 grid grid-cols-3 gap-1.5">
                    {awdiveStatus.active ? (
                      <button
                        type="button"
                        onClick={() => {
                          onAwdiveStop?.()
                          setDiveOpen(false)
                        }}
                        className={`col-span-3 flex items-center justify-center gap-1.5 rounded-[8px] border border-[#f87171]/50 bg-[#f87171]/18 px-2 py-1.5 text-[11px] font-semibold text-red-100 ${BAR_TRANSITION} hover:bg-[#f87171]/28 ${FOCUS_RING}`}
                      >
                        <Square className="h-3 w-3" />
                        <span>Stop Now (Esc×2)</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onAwdiveToggle?.()
                            setDiveOpen(false)
                          }}
                          className={`rounded-[8px] border border-[#38bdf8]/35 bg-[#38bdf8]/14 px-2 py-1.5 text-[10px] font-semibold text-sky-200 ${BAR_TRANSITION} hover:bg-[#38bdf8]/24 ${FOCUS_RING}`}
                        >
                          ◎ HUD
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onAwdiveGuide?.()
                            setDiveOpen(false)
                          }}
                          className={`rounded-[8px] border border-white/[0.10] bg-white/[0.05] px-2 py-1.5 text-[10px] font-semibold text-slate-200 ${BAR_TRANSITION} hover:bg-white/[0.10] ${FOCUS_RING}`}
                        >
                          ◎ Guide
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onAwdiveVoice?.()
                            setDiveOpen(false)
                          }}
                          className={`inline-flex items-center justify-center gap-1 rounded-[8px] border border-white/[0.10] bg-white/[0.05] px-2 py-1.5 text-[10px] font-semibold text-slate-200 ${BAR_TRANSITION} hover:bg-white/[0.10] ${FOCUS_RING}`}
                        >
                          <Mic className="h-3 w-3" strokeWidth={1.6} />
                          <span>Voice</span>
                        </button>
                      </>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      const q = diveGoal.trim()
                      if (!q) return
                      onAwdiveRun?.(q, 'drive')
                      setDiveGoal('')
                      setDiveOpen(false)
                    }}
                    className="mb-2 flex items-center gap-1"
                  >
                    <input
                      value={diveGoal}
                      onChange={(e) => setDiveGoal(e.target.value)}
                      placeholder="Drive or guide desktop..."
                      className={`flex-1 rounded-[8px] border border-white/[0.10] bg-black/45 px-2.5 py-1 text-[11px] text-[#f1f5f9] placeholder:text-[#7b8ba1] focus:border-[#38bdf8]/50 ${FOCUS_RING}`}
                    />
                    <button
                      type="submit"
                      className={`rounded-[8px] bg-[#38bdf8] px-2.5 py-1 text-[10px] font-bold text-[#03101e] ${BAR_TRANSITION} hover:bg-sky-300 ${FOCUS_RING}`}
                    >
                      Go
                    </button>
                  </form>

                  <div className="flex items-center justify-between text-[10px] text-[#94a3b8]">
                    <button
                      type="button"
                      onClick={() => onAwdiveTogglePrivacy?.()}
                      className={`rounded-[6px] border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-200 ${BAR_TRANSITION} hover:border-[#38bdf8]/45 ${FOCUS_RING}`}
                    >
                      Shield: {awdiveStatus.privacyMask ? 'ON' : 'OFF'}
                    </button>
                    <span className="truncate pl-2 font-mono text-[9.5px] text-[#7b8ba1]">
                      Ctrl+Space · Esc×2 abort
                    </span>
                  </div>
                </>
              ) : (
                <div className="space-y-2 text-[10.5px] text-slate-300">
                  <p className="leading-relaxed text-[#94a3b8]">
                    Real-time voice &amp; vision assistant for hands-free desktop guidance across HearthOS, AitherOS, UprizeOS, and FAIRIES.
                  </p>
                  {!localProbingEnabled && (
                    <p className="rounded-[8px] border border-[#f5a642]/30 bg-[#f5a642]/10 px-2.5 py-1.5 text-[10px] text-amber-200">
                      Local desktop bridge stays quiet on public web hosts until you choose to connect.
                    </p>
                  )}
                  {diveHintMsg && (
                    <div className="rounded-[8px] border border-[#38bdf8]/30 bg-[#38bdf8]/10 px-2.5 py-1.5 text-[9.5px] text-sky-200">
                      {diveHintMsg}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        enableLocalNodeProbing()
                        setDiveHintMsg('Checking for local desktop agent…')
                        onAwdiveRefresh?.()
                      }}
                      className={`flex-1 rounded-[8px] border border-white/[0.12] bg-white/[0.06] px-2 py-1.5 text-[10px] font-semibold text-[#f1f5f9] ${BAR_TRANSITION} hover:bg-white/[0.12] ${FOCUS_RING}`}
                    >
                      {localProbingEnabled ? 'Retry Local' : 'Connect Local'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closeAllMenus()
                        onToggleCopilot()
                      }}
                      className={`flex-1 rounded-[8px] border border-[#38bdf8]/40 bg-[#38bdf8]/16 px-2 py-1.5 text-[10px] font-semibold text-sky-200 ${BAR_TRANSITION} hover:bg-[#38bdf8]/24 ${FOCUS_RING}`}
                    >
                      Use Copilot
                    </button>
                  </div>
                  <details className="rounded-[8px] border border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5 text-[9.5px] text-[#94a3b8]">
                    <summary className="cursor-pointer select-none font-medium text-slate-300 hover:text-[#f1f5f9]">
                      Local daemon setup details
                    </summary>
                    <div className="mt-1.5 space-y-1 font-mono text-[9px] text-[#94a3b8]">
                      <div>
                        Linux: <span className="text-[#f1f5f9]">systemctl --user start awdive.service</span>
                      </div>
                      <div>
                        Desktop CLI: <span className="text-[#f1f5f9]">awdive serve</span>
                      </div>
                    </div>
                  </details>
                  {localProbingEnabled && !isLoopbackHostname() && (
                    <button
                      type="button"
                      onClick={() => {
                        disableLocalNodeProbing()
                        setDiveHintMsg('Local bridge polling paused.')
                      }}
                      className={`w-full rounded-[8px] border border-white/[0.08] bg-transparent px-2 py-1 text-[9.5px] text-[#94a3b8] ${BAR_TRANSITION} hover:bg-white/[0.05] hover:text-[#f1f5f9] ${FOCUS_RING}`}
                    >
                      Pause local bridge checks
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Capsule 1: Privacy / Voice Mic / Audio TTS */}
        <div
          className={`flex h-[24px] shrink-0 items-center gap-1 rounded-[6px] border px-1.5 font-mono text-[10px] ${BAR_TRANSITION} ${
            voiceListening
              ? 'border-[#38bdf8]/55 bg-[#38bdf8]/14 text-sky-200'
              : 'border-white/[0.08] bg-white/[0.025] text-[#94a3b8]'
          }`}
        >
          <button
            type="button"
            onClick={onToggleFieldOnly}
            aria-label="Toggle Particle Sculpt View (Alt+S)"
            aria-pressed={fieldOnly}
            title="Toggle Particle Sculpt View (Alt+S)"
            className={`hidden rounded-[6px] p-0.5 opacity-85 ${BAR_TRANSITION} hover:text-[#f1f5f9] hover:opacity-100 ${FOCUS_RING} 2xl:inline-flex`}
          >
            {fieldOnly ? (
              <Eye className="h-3.5 w-3.5 text-[#38bdf8]" strokeWidth={1.6} />
            ) : (
              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleVoice}
            aria-label={voiceListening ? 'Stop Voice Listening (Alt+V)' : 'Start Voice Control (Alt+V)'}
            aria-pressed={voiceListening}
            title={voiceListening ? 'Stop Voice Listening (Alt+V)' : 'Start Voice Control (Alt+V)'}
            className={`flex items-center gap-1 rounded-[6px] p-0.5 font-medium ${BAR_TRANSITION} hover:text-[#f1f5f9] ${FOCUS_RING}`}
          >
            {voiceListening ? (
              <Mic
                className="h-3.5 w-3.5 animate-pulse text-[#38bdf8] motion-reduce:animate-none"
                strokeWidth={1.6}
              />
            ) : (
              <MicOff className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleTts}
            aria-label={ttsEnabled ? 'Mute spoken replies' : 'Enable spoken replies'}
            aria-pressed={ttsEnabled}
            title={ttsEnabled ? 'Mute spoken replies' : 'Enable spoken replies'}
            className={`hidden items-center gap-1 rounded-[6px] p-0.5 opacity-85 ${BAR_TRANSITION} hover:text-[#f1f5f9] hover:opacity-100 ${FOCUS_RING} lg:flex`}
          >
            {ttsEnabled ? (
              <Volume2 className="h-3.5 w-3.5" strokeWidth={1.6} />
            ) : (
              <VolumeX className="h-3.5 w-3.5 opacity-65" strokeWidth={1.6} />
            )}
            <span className="hidden text-[9.5px] tracking-[0.06em] 2xl:inline">
              {voiceListening ? 'ON' : ttsEnabled ? 'TTS' : 'MUTE'}
            </span>
          </button>
        </div>

        {/* Capsule 2b: Calm & System Care */}
        <button
          type="button"
          onClick={onOpenSettings}
          title="System Care, Calm Mode & Reduce Motion"
          className={`hidden h-[24px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[6px] border border-white/[0.08] bg-white/[0.025] px-2 text-[10.5px] font-medium text-[#94a3b8] ${BAR_TRANSITION} hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-[#f1f5f9] active:scale-[0.97] ${FOCUS_RING} 2xl:flex`}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
          <span>Calm</span>
        </button>

        {/* Capsule 2: Live Agents Working + Compute */}
        <button
          type="button"
          onClick={() => onSelectWorkspace(2)}
          title={`Live BeadSpace — ${activeAgentsCount}/${totalBeadsCount} Agents Working · ${computePct}% Compute (Workspace 2)`}
          className={`hidden h-[24px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[6px] border border-white/[0.08] bg-white/[0.025] px-2 font-mono text-[10px] tabular-nums text-slate-200 ${BAR_TRANSITION} hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-[#f1f5f9] active:scale-[0.97] ${FOCUS_RING} xl:flex`}
        >
          <Activity className="h-3.5 w-3.5 shrink-0 text-[#f5a642]" strokeWidth={1.6} />
          <span>
            {activeAgentsCount}/{totalBeadsCount}
          </span>
          <span className="hidden text-[#7b8ba1] 2xl:inline">{computePct}%</span>
        </button>

        {/* Capsule 2c: Sovereign Usage & Quota Headroom */}
        {quotaLabel && (
          <button
            type="button"
            data-uprize-waybar-quota="true"
            onClick={onOpenBackends}
            title={quotaTitle || 'AI Usage & Quota Headroom'}
            className={`hidden h-[24px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[6px] border border-white/[0.08] bg-white/[0.025] px-2 font-mono text-[10px] tabular-nums text-slate-200 ${BAR_TRANSITION} hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-[#f1f5f9] active:scale-[0.97] ${FOCUS_RING} xl:flex`}
          >
            <span>{quotaLabel}</span>
          </button>
        )}

        {/* Capsule 3: Network + Rolodex + Copilot + Radial */}
        <div className="hidden h-[24px] shrink-0 items-center gap-1 rounded-[6px] border border-white/[0.08] bg-white/[0.025] px-1.5 text-[#94a3b8] lg:flex">
          <Wifi
            className="hidden h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)] 2xl:block"
            strokeWidth={1.6}
          />
          <button
            type="button"
            onClick={onToggleRolodex}
            aria-label="Toggle 3D Rolodex (Alt+R)"
            aria-pressed={rolodexOpen}
            title="3D Rolodex (Alt+R)"
            className={`rounded-[6px] p-0.5 ${BAR_TRANSITION} ${FOCUS_RING} ${
              rolodexOpen ? 'bg-[#f5a642]/16 text-[#f5a642]' : 'hover:bg-white/[0.07] hover:text-[#f1f5f9]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={onToggleCopilot}
            aria-label="Toggle Copilot Drawer (Alt+C)"
            aria-pressed={copilotOpen}
            title="Copilot Drawer (Alt+C)"
            className={`rounded-[6px] p-0.5 ${BAR_TRANSITION} ${FOCUS_RING} ${
              copilotOpen
                ? 'bg-[#38bdf8]/16 text-[var(--dg-accent,#38bdf8)]'
                : 'hover:bg-white/[0.07] hover:text-[#f1f5f9]'
            }`}
          >
            <Bot className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={onToggleRadial}
            aria-label="Toggle Radial Quick Menu (Alt+Space)"
            aria-pressed={radialOpen}
            title="Radial Quick Menu (Alt+Space)"
            className={`rounded-[6px] p-0.5 ${BAR_TRANSITION} ${FOCUS_RING} ${
              radialOpen
                ? 'bg-[#38bdf8]/16 text-[var(--dg-accent,#38bdf8)]'
                : 'hover:bg-white/[0.07] hover:text-[#f1f5f9]'
            }`}
          >
            <Compass className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>

        {/* Universal + Connect Workspace Button */}
        {onOpenConnectWorkspace && (
          <button
            type="button"
            data-waybar-connect-workspace="true"
            onClick={onOpenConnectWorkspace}
            title="Connect Coding Agents, Remote MCPs, Local mcp.json & External A2A/ACP"
            className={`hidden h-[24px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[6px] border border-white/[0.11] bg-white/[0.035] px-2 text-[10.5px] font-medium text-[#f1f5f9] ${BAR_TRANSITION} hover:border-[#38bdf8]/50 hover:bg-[#38bdf8]/12 active:scale-[0.97] ${FOCUS_RING} md:flex`}
          >
            <Plug
              className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]"
              strokeWidth={1.6}
            />
            <span>+ Connect</span>
          </button>
        )}

        {/* Self-Service Download / Orientation / OccupySaaS */}
        <button
          type="button"
          onClick={() => onOpenOnboarding('download')}
          aria-label="Orientation and Download Setup (Alt+O)"
          title="Orientation, Self-Service Download & OccupySaaS Connect (Alt+O)"
          className={`flex h-[24px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[6px] border border-white/[0.08] bg-white/[0.025] px-1.5 text-[10.5px] font-medium text-slate-200 ${BAR_TRANSITION} hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-[#f1f5f9] active:scale-[0.97] ${FOCUS_RING} 2xl:px-2`}
        >
          <Download
            className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]"
            strokeWidth={1.6}
          />
          <span className="hidden 2xl:inline">Setup</span>
        </button>

        {/* Notification / Quick Task Bell */}
        <button
          type="button"
          onClick={onOpenTaskDrawer}
          aria-label={taskCount > 0 ? `Quick Tasks & Alerts (${taskCount})` : 'Quick Tasks & Alerts (Alt+T)'}
          title="Quick Tasks & Alerts (Alt+T)"
          className={`relative flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-[6px] text-[#94a3b8] ${BAR_TRANSITION} hover:bg-white/[0.07] hover:text-[#f1f5f9] active:scale-[0.95] ${FOCUS_RING}`}
        >
          <Bell className="h-3.5 w-3.5" strokeWidth={1.6} />
          {taskCount > 0 && (
            <span className="absolute right-0.5 top-0.5 flex h-3 min-w-[12px] items-center justify-center rounded-full bg-[var(--dg-accent,#38bdf8)] px-0.5 font-mono text-[8px] font-bold tabular-nums text-[#03101e]">
              {taskCount}
            </span>
          )}
        </button>

        {/* Signature User/OS Badge */}
        <button
          type="button"
          onClick={onToggleRadial}
          aria-label="Open Aither Quick Menu (Alt+Space)"
          aria-pressed={radialOpen}
          title={`${activeTierSpec.label} Quick Menu (Alt+Space)`}
          className={`flex h-[24px] shrink-0 items-center justify-center whitespace-nowrap rounded-[6px] border px-1.5 font-mono text-[10px] font-semibold tracking-wider ${BAR_TRANSITION} active:scale-[0.96] ${FOCUS_RING} ${
            radialOpen
              ? 'border-[#38bdf8]/55 bg-[#38bdf8]/18 text-[#f1f5f9]'
              : 'border-white/[0.11] bg-white/[0.05] text-[#f1f5f9] hover:border-white/[0.20] hover:bg-white/[0.10]'
          }`}
        >
          UP
        </button>
      </div>
    </header>
  )
}

export const WaybarTopBar = memo(WaybarTopBarImpl)
WaybarTopBar.displayName = 'WaybarTopBar'

export default WaybarTopBar
