'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   WAYBAR TOP BAR — Aitherium Engineering Dark Glass Top Bar

   Mirrors the native Hyprland Waybar geometry, hairline glass capsules, and controls:
     LEFT:   [▲ uprizeos]  Files / Terminal / Browser  [1][2][3][4] +  [Workspace]
     CENTER: Sat 12 Dec  23:22
     RIGHT:  [Dive] [Voice/Audio] [Agents · Compute] [Rolodex/Copilot/Radial] [Setup] [UP]
   ═══════════════════════════════════════════════════════════════════════════ */

import { useEffect, useRef, useState } from 'react'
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
  activeOsTier?: 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'
  pulseStatus?: WaybarPulseStatus
}

const WORKSPACES: readonly { id: UprizeWorkspaceId; title: string }[] = [
  { id: 1, title: 'Workspace 1 — Swarm Desktop & Radial' },
  { id: 2, title: 'Workspace 2 — Live Agents Working (BeadSpace)' },
  { id: 3, title: 'Workspace 3 — Planet Earth 3D Globe' },
  { id: 4, title: 'Workspace 4 — Dynamic AI Apps (A2UI / MCP-to-UI)' },
]

export function WaybarTopBar({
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
  activeOsTier = 'uprizeos',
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
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [sysOpen, modeOpen, diveOpen])

  const closeAllMenus = () => {
    setSysOpen(false)
    setModeOpen(false)
    setDiveOpen(false)
  }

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
      style={{
        background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 90%, transparent)',
        borderColor: 'var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.07))',
        color: 'var(--dg-fg, #f1f5f9)',
      }}
      className="fixed inset-x-0 top-0 z-[50] flex h-[34px] items-center justify-between gap-2 border-b px-2.5 font-sans text-[11px] backdrop-blur-2xl lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
    >
      {/* ── LEFT WAYBAR CLUSTER ── */}
      <div className="flex min-w-0 items-center gap-1.5">
        {/* Brand Trigger */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setModeOpen(false)
              setDiveOpen(false)
              setSysOpen((v) => !v)
            }}
            className="flex h-[24px] items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 text-[11px] font-medium tracking-[-0.015em] transition hover:border-white/[0.16] hover:bg-white/[0.06]"
            style={{
              color: 'var(--dg-fg, #f1f5f9)',
            }}
            title={
              activeOsTier === 'hearth'
                ? 'HomeOS · Personal & Family Seed (Hearth Theme)'
                : activeOsTier === 'aitheros'
                  ? 'AitherOS · OpenAW + Aitherium Developer & Platform OS'
                  : activeOsTier === 'fairies'
                    ? 'FAIRIES · THE Spatial OS · 1M Particles · Planet Earth · GPU Cluster'
                    : 'UprizeOS · Pure Business 10-Headed Hydra + Aitherium'
            }
          >
            <span style={{ color: 'var(--dg-accent, ' + accentHex + ')' }}>
              {activeOsTier === 'hearth' ? '✿' : activeOsTier === 'aitheros' ? '◈' : activeOsTier === 'fairies' ? '✦' : '▲'}
            </span>
            <span className="font-semibold">{activeOsTier === 'hearth' ? 'homeos' : activeOsTier === 'aitheros' ? 'aitheros' : activeOsTier === 'fairies' ? 'fairies' : 'uprizeos'}</span>
            <span className={`hidden font-mono text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)] ${activeOsTier === 'fairies' ? 'xl:inline' : 'lg:inline'}`}>
              {activeOsTier === 'hearth' ? 'Hearth' : activeOsTier === 'aitheros' ? 'Dev' : activeOsTier === 'fairies' ? 'Spatial' : 'Hydra'}
            </span>
          </button>

          {sysOpen && (
            <div
              style={{
                background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)',
                borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.08))',
              }}
              className="absolute left-0 top-[30px] z-[65] w-60 rounded-xl border p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_24px_64px_rgba(0,0,0,0.78)] backdrop-blur-2xl"
            >
              <div className="px-2 py-1 text-[9px] uppercase tracking-wider text-slate-500">
                {activeOsTier === 'hearth'
                  ? 'HomeOS · OpenAW Personal'
                  : activeOsTier === 'aitheros'
                    ? 'AitherOS · Dev & Platform OS'
                    : activeOsTier === 'fairies'
                      ? 'FAIRIES · GPU Cluster OS'
                      : 'UprizeOS · Business & Enterprise OS'}
                <div className="text-[8.5px] normal-case text-sky-400/80">
                  {activeOsTier === 'hearth'
                    ? 'Ask · Search · Feed · Spaces · Notes'
                    : activeOsTier === 'aitheros'
                      ? 'OpenAW + Aitherium · awsh · MCP · Repos'
                      : activeOsTier === 'fairies'
                        ? '1M Particles · Planet Earth · a30.sh'
                        : '10-Headed Hydra · Morning Brief · Roles'}
                </div>
              </div>
              {onOpenServerManager && (
                <button
                  type="button"
                  onClick={() => {
                    setSysOpen(false)
                    onOpenServerManager()
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] font-semibold text-sky-200 hover:bg-sky-500/15"
                >
                  <span className="flex items-center gap-1.5">
                    <Server className="h-3 w-3 text-sky-400" />
                    <span>Server Manager</span>
                  </span>
                  <span className="text-[9px] text-sky-300/80">Roles</span>
                </button>
              )}
              {onOpenA2aStudio && (
                <button
                  type="button"
                  onClick={() => {
                    setSysOpen(false)
                    onOpenA2aStudio()
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] font-semibold text-sky-200 hover:bg-sky-500/15"
                >
                  <span className="flex items-center gap-1.5">
                    <Bot className="h-3 w-3 text-sky-300" />
                    <span>A2A · MCP Studio</span>
                  </span>
                  <span className="text-[9px] text-sky-300/80">Hydra</span>
                </button>
              )}
              {onOpenConnectWorkspace && (
                <button
                  type="button"
                  onClick={() => {
                    setSysOpen(false)
                    onOpenConnectWorkspace()
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] font-semibold text-sky-200 hover:bg-sky-500/15"
                >
                  <span className="flex items-center gap-1.5">
                    <Plug className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
                    <span>Connect · Agents &amp; MCP</span>
                  </span>
                  <span className="font-mono text-[9px] text-sky-300/80">+ Connect</span>
                </button>
              )}
              {onOpenServerOobe && (
                <button
                  type="button"
                  onClick={() => {
                    setSysOpen(false)
                    onOpenServerOobe()
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] text-sky-200 hover:bg-sky-500/15"
                >
                  <span>Server Setup OOBE (4-Step)</span>
                  <span className="text-[9px] text-sky-300/80">Setup</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSysOpen(false)
                  onSpawnDynamicApp()
                }}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] text-sky-300 hover:bg-sky-500/12"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3" />
                  <span>Generate AI App</span>
                </span>
                <span className="text-[9px] text-slate-400">/</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSysOpen(false)
                  onCycleDensity()
                }}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] text-slate-200 hover:bg-white/[0.06]"
              >
                <span>Swarm Particles</span>
                <span style={{ color: accentHex }}>
                  {densityLabel}
                  {fps > 0 ? ` · ${fps}fps` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSysOpen(false)
                  onCycleScene()
                }}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] text-slate-200 hover:bg-white/[0.06]"
              >
                <span>Swarm Geometry</span>
                <span className="text-slate-400">{sceneName}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSysOpen(false)
                  onShowDesktop()
                }}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] text-slate-200 hover:bg-white/[0.06]"
              >
                <span>Show Desktop</span>
                <span className="text-slate-500">Alt+D</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSysOpen(false)
                  onOpenOnboarding('tour')
                }}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] text-sky-300 hover:bg-sky-500/12"
              >
                <span>Orientation & Download</span>
                <span className="text-[9px] text-slate-400">Alt+O</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSysOpen(false)
                  onOpenOnboarding('occupysaas')
                }}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] text-amber-300 hover:bg-amber-500/12"
              >
                <span>Connect OccupySaaS</span>
                <span className="text-[9px] text-slate-400">Devs</span>
              </button>
              <div className="my-1 h-px bg-white/[0.08]" />
              {isNativeSpatialDesktop() && (
                <>
                  <div className="px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-slate-500">
                    Native Host Suite
                  </div>
                  {(
                    [
                      { id: 'aitherone', label: 'AitherOne Suite', tag: ':8224' },
                      { id: 'awdesk', label: 'Aither Desk (awdesk)', tag: ':47931' },
                      { id: 'decisions', label: 'Decision Cards', tag: 'Inbox' },
                      { id: 'aithermail', label: 'AitherMail', tag: ':8205' },
                      { id: 'aitherbrowser', label: 'AitherBrowser', tag: ':8132' },
                      { id: 'nexus', label: 'Aither Nexus', tag: 'Docs' },
                      { id: 'awsh', label: 'AitherShell (awsh)', tag: 'Shell' },
                      { id: 'awnode', label: 'awdk / awnode Stack', tag: 'aw*' },
                      { id: 'strata', label: 'AitherStrata Files', tag: ':9445' },
                      { id: 'care', label: 'System Care & Calm', tag: ':9443' },
                      { id: 'swarm', label: 'Swarm Board', tag: ':9446' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSysOpen(false)
                        invokeNativeSpatial('app.open', { app: item.id })
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] text-sky-200 hover:bg-sky-500/12"
                    >
                      <span>{item.label}</span>
                      <span className="font-mono text-[9px] text-slate-400">{item.tag}</span>
                    </button>
                  ))}
                  <div className="my-1 h-px bg-white/[0.08]" />
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setSysOpen(false)
                  onOpenSettings()
                }}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] text-slate-200 hover:bg-white/[0.06]"
              >
                <span>System Settings</span>
                <span className="text-slate-500">Window</span>
              </button>
            </div>
          )}
        </div>

        {/* Waybar Quick OS Basic Launchers: Server Manager · A2A · Hydra Desk (lg+) + Files · Terminal · Browser (sm+) */}
        <div className="hidden items-center gap-0.5 sm:flex">
          {onOpenServerManager && (
            <button
              type="button"
              data-waybar-server-manager="true"
              onClick={onOpenServerManager}
              title="UprizeOS Server Manager — Roles, Business Solutions, Blueprints, Domain Join & Caddy Ingress"
              className="mr-0.5 hidden h-[24px] items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.025] px-2 text-[10.5px] font-medium text-slate-200 transition hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-white xl:flex"
            >
              <Server className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              <span>Server</span>
            </button>
          )}
          {onOpenA2aStudio && (
            <button
              type="button"
              data-waybar-a2a-studio="true"
              onClick={onOpenA2aStudio}
              title="A2A/1.0 · MCP-to-UI Studio · 10-Headed Occupy Hydra & 60s Morning Brief"
              className="mr-0.5 hidden h-[24px] items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.025] px-2 text-[10.5px] font-medium text-slate-200 transition hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-white lg:flex"
            >
              <Bot className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
              <span className="hidden xl:inline">A2A · MCP</span>
            </button>
          )}
          <button
            type="button"
            data-waybar-hydra-desk-toggle="true"
            aria-pressed={shellMode === 'hydra'}
            onClick={() => onSelectShellMode(shellMode === 'hydra' ? 'workspace' : 'hydra')}
            title={
              shellMode === 'hydra'
                ? 'Active: Hydra Desk — Pure Business 10-Headed Hydra Mode (Click to switch to Spatial Workspace)'
                : 'Switch to Hydra Desk — Calm Matte Obsidian 10-Headed Business Mode (zero spatial clutter)'
            }
            className={`mr-0.5 hidden h-[24px] items-center gap-1 rounded-md border px-2 text-[10.5px] font-medium transition ${activeOsTier === 'fairies' ? '2xl:flex' : 'lg:flex'} ${
              shellMode === 'hydra'
                ? 'border-white/[0.16] bg-white/[0.08] text-white'
                : 'border-white/[0.08] bg-white/[0.02] text-slate-300 hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <span>Hydra Desk</span>
            {shellMode === 'hydra' && (
              <span className="hidden font-mono text-[9.5px] text-[var(--dg-muted,#64748b)] 2xl:inline">↔ Spatial</span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenFiles}
            title="Files (Alt+E)"
            className="flex h-[24px] w-[24px] items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <Folder className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={onOpenTerminal}
            title="Terminal"
            className="flex h-[24px] w-[24px] items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <Terminal className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={onOpenBrowser}
            title="Browser"
            className="flex h-[24px] w-[24px] items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <Globe className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>

        {/* Waybar Numbered Workspaces: 1 [2] 3 4 + (hidden below lg so 720px never overlaps) */}
        <div className="hidden items-center gap-0.5 pl-0.5 lg:flex">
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
                onClick={() => onSelectWorkspace(ws.id)}
                title={wsTitle}
                className={`relative flex h-[24px] w-[24px] items-center justify-center rounded-md text-[11px] font-semibold transition ${
                  active
                    ? 'bg-[#171D2B] text-white'
                    : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                }`}
              >
                <span>{ws.id}</span>
                {active && (
                  <span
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
            title="Generate new Dynamic AI App (+)"
            className="flex h-[24px] w-[22px] items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.08] hover:text-sky-300"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* FAIRIES NeuralNet + Live AitherPulse Vital Pill (visible down to md) */}
        {activeOsTier === 'fairies' && (() => {
          const activePain = pulseStatus?.activePain ?? 0
          const painLevel = (pulseStatus?.painLevel || 'none').toLowerCase()
          const isCritical = painLevel === 'high' || painLevel === 'critical'
          const isWarn = !isCritical && (activePain > 0 || painLevel === 'elevated' || painLevel === 'moderate' || painLevel === 'low')
          const dotClass = isCritical
            ? 'bg-red-400 shadow-[0_0_6px_rgba(248,113,113,0.85)]'
            : isWarn
              ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
              : 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.75)]'
          const pillTone = isCritical
            ? 'border-red-400/45 bg-red-500/15 text-red-200 hover:border-red-300/65'
            : isWarn
              ? 'border-amber-400/45 bg-amber-500/15 text-amber-200 hover:border-amber-300/65'
              : workspace === 4
                ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-sky-400/35 hover:text-sky-200'
          const pulseSummary = activePain > 0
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
            activePain > 0 ? `${activePain} active pain (${painLevel})` : 'healthy / calm'
          }${pulseMetric} — click to open FAIRIES WS4 NeuralNet`
          return (
            <div className="hidden shrink-0 items-center gap-1 md:inline-flex">
              <button
                type="button"
                data-waybar-neuralnet="true"
                onClick={() => onSelectWorkspace(4)}
                title="Open Full-Platform AitherNet Universe, L0-L12 NeuralNet & AitherPulse (WS4)"
                className={`hidden h-[24px] items-center gap-1 rounded-md border px-2 font-mono text-[10.5px] font-medium transition md:inline-flex ${
                  workspace === 4
                    ? 'border-sky-400/45 bg-sky-500/20 text-sky-200'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-sky-400/35 hover:text-sky-200'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                <span>NeuralNet</span>
              </button>
              <button
                type="button"
                data-waybar-pulse-pill="true"
                data-pulse-state={isCritical ? 'critical' : isWarn ? 'warn' : 'healthy'}
                onClick={() => onSelectWorkspace(4)}
                title={pulseTitle}
                aria-label={pulseTitle}
                className={`hidden h-[24px] items-center gap-1 rounded-md border px-2 font-mono text-[10.5px] tabular-nums font-medium transition md:inline-flex ${pillTone}`}
              >
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
                <Activity className="h-3 w-3 shrink-0 text-sky-400" strokeWidth={1.7} />
                <span>{pulseSummary}</span>
                {pulseMetric && <span className="hidden text-slate-400 2xl:inline">{pulseMetric}</span>}
              </button>
            </div>
          )
        })()}

        {/* Workspace Profile Pill (`[⊞ Workspace ▾]`) — hidden below 2xl so it never crowds the centered clock */}
        <div className="relative hidden shrink-0 2xl:block">
          <button
            type="button"
            onClick={() => {
              setSysOpen(false)
              setDiveOpen(false)
              setModeOpen((v) => !v)
            }}
            className="flex h-[24px] items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#111622] px-2 text-[11px] text-slate-200 transition hover:border-white/20 hover:text-white"
            title="Switch Hydra Desk / Workspace / Zen / Power Mode"
          >
            <LayoutGrid className="h-3 w-3 text-slate-400" />
            <span>{modeLabel}</span>
            <ChevronDown className="h-2.5 w-2.5 text-slate-500" />
          </button>
          {modeOpen && (
            <div className="absolute left-0 top-[30px] z-[65] w-52 rounded-xl border border-white/[0.12] bg-[#070B12]/96 p-1 shadow-2xl backdrop-blur-2xl">
              {(['hydra', 'workspace', 'zen', 'power'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    onSelectShellMode(m)
                    setModeOpen(false)
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] ${
                    m === shellMode
                      ? 'bg-white/[0.10] font-semibold text-white'
                      : 'text-slate-300 hover:bg-white/[0.06]'
                  }`}
                >
                  <span className={m === 'hydra' ? 'font-semibold text-sky-300' : 'capitalize'}>
                    {m === 'hydra' ? 'Hydra Desk' : m}
                  </span>
                  <span className="text-[9px] text-slate-500">
                    {m === 'hydra'
                      ? 'Pure Business'
                      : m === 'zen'
                        ? 'Clean'
                        : m === 'power'
                          ? 'Dense'
                          : 'Spatial'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Waybar Open Window Tabs Strip (`• Browser  ✦ Budget Studio  +2`) — constrained inside left grid track so clock never collides */}
        {openWindows.length > 0 && shellMode !== 'hydra' && (
          <div className="hidden min-w-0 flex-1 items-center gap-1 overflow-hidden pl-1 2xl:flex">
            {openWindows.slice(0, 3).map((w) => (
              <button
                key={`${w.kind}_${w.id}`}
                type="button"
                onClick={() => onFocusWindow(w.id, w.kind)}
                title={w.title}
                className={`flex h-[22px] max-w-[118px] items-center gap-1 rounded-md px-1.5 text-[10px] transition ${
                  w.focused && !w.minimized
                    ? 'bg-white/[0.10] text-white'
                    : w.minimized
                      ? 'text-slate-500 hover:text-slate-300'
                      : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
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
              <span className="text-[10px] text-slate-500">+{openWindows.length - 3}</span>
            )}
          </div>
        )}
      </div>

      {/* ── CENTER WAYBAR CLOCK (exact `Sat 12 Dec  23:22` format + live Voice preview) ── */}
      <div className="pointer-events-none hidden shrink-0 items-center justify-self-center gap-2 whitespace-nowrap px-1 lg:flex">
        {voiceListening ? (
          <span className="flex items-center gap-1.5 rounded-full border border-sky-400/45 bg-sky-500/15 px-3 py-0.5 text-[10px] font-semibold text-sky-200">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-ping" />
            <span className="max-w-[260px] truncate">
              {voiceTranscript || 'Listening — speak any command or app to generate...'}
            </span>
          </span>
        ) : (
          <span className="text-[11px] font-medium tracking-wide text-slate-200">
            {dateTimeText || 'UprizeOS'}
          </span>
        )}
      </div>

      {/* ── RIGHT WAYBAR GROUPED STATUS CAPSULES ── */}
      <div className="flex shrink-0 items-center justify-self-end gap-1.5">
        {/* Capsule 0: Shared awdive Real-Time Screen Agent (:9452 — hidden below lg so 720px never overlaps) */}
        <div className="relative hidden shrink-0 lg:block">
          <button
            type="button"
            data-awdive-pill=""
            onClick={() => {
              setSysOpen(false)
              setModeOpen(false)
              const next = !diveOpen
              setDiveOpen(next)
              if (next && localProbingEnabled) onAwdiveRefresh?.()
            }}
            title={
              awdiveStatus.online
                ? `awdive · ${awdiveStatus.osBrand} (${awdiveStatus.active ? (awdiveStatus.mode === 'guide' ? 'Guiding' : 'Driving') : 'Ready'}) · Ctrl+Space`
                : 'awdive Real-Time Screen Agent (Ctrl+Space) — Click to drive, guide, or connect local daemon (:9452)'
            }
            className={`flex h-[24px] items-center gap-1 rounded-full border px-2 text-[10px] font-semibold transition ${
              awdiveStatus.pausedTakeover
                ? 'border-amber-400/55 bg-amber-500/18 text-amber-200'
                : awdiveStatus.active && awdiveStatus.mode === 'guide'
                  ? 'border-sky-400/55 bg-sky-500/18 text-sky-200'
                  : awdiveStatus.active
                    ? 'border-sky-400/65 bg-sky-500/20 text-sky-200'
                    : awdiveStatus.online
                      ? 'border-sky-400/35 bg-[#0E1520] text-slate-100 hover:border-sky-400/60'
                      : 'border-white/[0.11] bg-[#0C1018] text-slate-300 hover:border-white/25 hover:text-white'
            }`}
          >
            <Crosshair
              className={`h-3 w-3 ${
                awdiveStatus.active ? 'animate-pulse text-sky-300' : awdiveStatus.online ? 'text-sky-400' : 'text-slate-400'
              }`}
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
              className="absolute right-0 top-[30px] z-[75] w-72 rounded-xl border border-white/[0.12] bg-[#070B12]/97 p-2.5 shadow-2xl backdrop-blur-2xl"
            >
              <div className="mb-2 flex items-center justify-between border-b border-white/[0.08] pb-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      awdiveStatus.online
                        ? awdiveStatus.active
                          ? 'animate-ping bg-sky-400'
                          : 'bg-sky-400'
                        : 'bg-slate-500'
                    }`}
                  />
                  <span className="text-[11px] font-bold tracking-wide text-white">
                    AWDIVE · SCREEN AGENT
                  </span>
                </div>
                <span className="rounded border border-white/[0.10] bg-white/[0.04] px-1.5 py-0.5 text-[9px] text-slate-300">
                  {awdiveStatus.online ? `:9452 · ${awdiveStatus.osBrand}` : 'OFFLINE'}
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
                        className="col-span-3 flex items-center justify-center gap-1.5 rounded-lg border border-rose-400/50 bg-rose-500/20 px-2 py-1.5 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/30"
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
                          className="rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1.5 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/25"
                        >
                          ◎ HUD
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onAwdiveGuide?.()
                            setDiveOpen(false)
                          }}
                          className="rounded-lg border border-white/[0.10] bg-white/[0.05] px-2 py-1.5 text-[10px] font-semibold text-slate-200 hover:bg-white/[0.10]"
                        >
                          ◎ Guide
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onAwdiveVoice?.()
                            setDiveOpen(false)
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.05] px-2 py-1.5 text-[10px] font-semibold text-slate-200 hover:bg-white/[0.10]"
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
                      className="flex-1 rounded-lg border border-white/[0.10] bg-black/55 px-2 py-1 text-[11px] text-white placeholder:text-slate-500 focus:border-sky-400/45 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-sky-400 px-2 py-1 text-[10px] font-bold text-slate-950 hover:brightness-110"
                    >
                      Go
                    </button>
                  </form>

                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <button
                      type="button"
                      onClick={() => onAwdiveTogglePrivacy?.()}
                      className="rounded border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-200 hover:border-sky-400/40"
                    >
                      Shield: {awdiveStatus.privacyMask ? 'ON' : 'OFF'}
                    </button>
                    <span className="truncate pl-2 text-[9.5px] text-slate-500">
                      Ctrl+Space · Esc×2 abort
                    </span>
                  </div>
                </>
              ) : (
                <div className="space-y-2 text-[10.5px] text-slate-300">
                  <p className="leading-relaxed text-slate-400">
                    Connects directly to the shared <span className="text-sky-300">awdive</span> real-time voice &amp; vision engine (<span className="text-slate-200">:9452</span>) running under AitherOS, Zen Mode, and UprizeOS.
                  </p>
                  {!localProbingEnabled && (
                    <p className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-2 py-1.5 text-[10px] text-amber-200">
                      Local loopback probing is off by default on public web hosts. Click below to probe <span className="font-mono">127.0.0.1:9452</span>.
                    </p>
                  )}
                  <div className="rounded-lg border border-white/[0.08] bg-black/55 px-2 py-1.5 font-mono text-[9.5px] text-sky-300">
                    Linux: <span className="text-white">systemctl --user start awdive.service</span>
                    <div className="mt-0.5 text-slate-400">macOS / Win / Web: run <span className="text-white">awdive serve</span> (:9452) or use Copilot</div>
                  </div>
                  {diveHintMsg && (
                    <div className="rounded-lg border border-sky-400/25 bg-sky-500/10 px-2 py-1 text-[9.5px] text-sky-200">
                      {diveHintMsg}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        enableLocalNodeProbing()
                        setDiveHintMsg('Probing 127.0.0.1:9452… (remains Offline if awdive daemon is not running)')
                        onAwdiveRefresh?.()
                      }}
                      className="flex-1 rounded-lg border border-white/[0.12] bg-white/[0.06] px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/[0.12]"
                    >
                      {localProbingEnabled ? 'Retry :9452' : 'Connect :9452'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closeAllMenus()
                        onToggleCopilot()
                      }}
                      className="flex-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/25"
                    >
                      Use Copilot
                    </button>
                  </div>
                  {localProbingEnabled && !isLoopbackHostname() && (
                    <button
                      type="button"
                      onClick={() => {
                        disableLocalNodeProbing()
                        setDiveHintMsg('Local :9452 probing paused.')
                      }}
                      className="w-full rounded-lg border border-white/[0.08] bg-transparent px-2 py-1 text-[9.5px] text-slate-400 hover:bg-white/[0.05] hover:text-slate-200"
                    >
                      Pause local :9452 probing
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Capsule 1: Privacy / Voice Mic / Audio TTS */}
        <div
          className={`flex h-[24px] items-center gap-1.5 rounded-md border px-2 font-mono text-[10px] transition ${
            voiceListening
              ? 'border-[var(--dg-accent,#38bdf8)]/50 bg-[var(--dg-accent,#38bdf8)]/12 text-sky-200'
              : 'border-white/[0.08] bg-white/[0.025] text-slate-300'
          }`}
        >
          <button
            type="button"
            onClick={onToggleFieldOnly}
            title="Toggle Particle Sculpt View (Alt+S)"
            className="hidden opacity-80 transition hover:text-white hover:opacity-100 lg:inline-flex"
          >
            {fieldOnly ? <Eye className="h-3.5 w-3.5" strokeWidth={1.6} /> : <EyeOff className="h-3.5 w-3.5" strokeWidth={1.6} />}
          </button>
          <button
            type="button"
            onClick={onToggleVoice}
            title={voiceListening ? 'Stop Voice Listening (Alt+V)' : 'Start Voice Control (Alt+V)'}
            className="flex items-center gap-1 font-medium transition hover:text-white"
          >
            {voiceListening ? (
              <Mic className="h-3.5 w-3.5 animate-pulse text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
            ) : (
              <MicOff className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleTts}
            title={ttsEnabled ? 'Mute spoken replies' : 'Enable spoken replies'}
            className="hidden items-center gap-1 opacity-85 transition hover:text-white hover:opacity-100 lg:flex"
          >
            {ttsEnabled ? <Volume2 className="h-3.5 w-3.5" strokeWidth={1.6} /> : <VolumeX className="h-3.5 w-3.5 opacity-60" strokeWidth={1.6} />}
            <span className="hidden text-[9.5px] tracking-[0.06em] xl:inline">{voiceListening ? 'ON' : ttsEnabled ? 'TTS' : 'MUTE'}</span>
          </button>
        </div>

        {/* Capsule 2b: Calm & System Care */}
        <button
          type="button"
          onClick={onOpenSettings}
          title="System Care, Calm Mode &amp; Reduce Motion"
          className="hidden h-[24px] items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.025] px-2 text-[10.5px] font-medium text-slate-300 transition hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-white 2xl:flex"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
          <span>Calm</span>
        </button>

        {/* Capsule 2: Live Agents Working + Compute */}
        <button
          type="button"
          onClick={() => onSelectWorkspace(2)}
          title="Live BeadSpace — Agents Working (Workspace 2)"
          className="hidden h-[24px] items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.025] px-2 font-mono text-[10px] text-slate-300 transition hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-white xl:flex"
        >
          <Activity className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.6} />
          <span>
            {activeAgentsCount}/{totalBeadsCount}
          </span>
          <span className="text-slate-500">{computePct}%</span>
        </button>

        {/* Capsule 2c: Sovereign Usage & Quota Headroom */}
        {quotaLabel && (
          <button
            type="button"
            data-uprize-waybar-quota="true"
            onClick={onOpenBackends}
            title={quotaTitle || 'AI Usage & Quota Headroom'}
            className="hidden h-[24px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-white/[0.08] bg-white/[0.025] px-2 font-mono text-[10px] text-slate-200 transition hover:border-white/[0.16] hover:bg-white/[0.06] xl:flex"
          >
            <span>{quotaLabel}</span>
          </button>
        )}

        {/* Capsule 3: Network + Rolodex + Copilot + Radial */}
        <div className="hidden h-[24px] items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.025] px-2 text-slate-400 lg:flex">
          <Wifi className="hidden h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)] md:block" strokeWidth={1.6} />
          <button
            type="button"
            onClick={onToggleRolodex}
            title="3D Rolodex (Alt+R)"
            className={`rounded p-0.5 transition ${
              rolodexOpen ? 'text-amber-300' : 'hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={onToggleCopilot}
            title="Copilot Drawer (Alt+C)"
            className={`rounded p-0.5 transition ${
              copilotOpen ? 'text-[var(--dg-accent,#38bdf8)]' : 'hover:text-white'
            }`}
          >
            <Bot className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={onToggleRadial}
            title="Radial Quick Menu (Alt+Space)"
            className={`rounded p-0.5 transition ${
              radialOpen ? 'text-[var(--dg-accent,#38bdf8)]' : 'hover:text-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>

        {/* Universal + Connect Workspace Button (hides cleanly below md/768px so zero 720px collision) */}
        {onOpenConnectWorkspace && (
          <button
            type="button"
            data-waybar-connect-workspace="true"
            onClick={onOpenConnectWorkspace}
            title="Connect Coding Agents (Antigravity, Claude Code, Codex, Cursor, Windsurf, Hermes), Remote MCPs, Local mcp.json &amp; External A2A/ACP"
            className="hidden h-[24px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-white/[0.12] bg-white/[0.04] px-2 text-[10.5px] font-medium text-slate-100 transition hover:border-[var(--dg-accent,#38bdf8)]/50 hover:bg-[var(--dg-accent,#38bdf8)]/12 hover:text-white md:flex"
          >
            <Plug className="h-3.5 w-3.5 shrink-0 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
            <span>+ Connect</span>
          </button>
        )}

        {/* Self-Service Download / Orientation / OccupySaaS */}
        <button
          type="button"
          onClick={() => onOpenOnboarding('download')}
          title="Orientation, Self-Service Download & OccupySaaS Dev Connect (Alt+O)"
          className="flex h-[24px] items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.025] px-2 text-[10.5px] font-medium text-slate-300 transition hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-white"
        >
          <Download className="h-3.5 w-3.5 text-[var(--dg-accent,#38bdf8)]" strokeWidth={1.6} />
          <span className="hidden sm:inline">Setup</span>
        </button>

        {/* Notification / Quick Task Bell */}
        <button
          type="button"
          onClick={onOpenTaskDrawer}
          title="Quick Tasks & Alerts (Alt+T)"
          className="relative flex h-[24px] w-[24px] items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
        >
          <Bell className="h-3.5 w-3.5" strokeWidth={1.6} />
          {taskCount > 0 && (
            <span className="absolute right-0.5 top-0.5 flex h-3 min-w-[12px] items-center justify-center rounded-full bg-[var(--dg-accent,#38bdf8)] px-0.5 font-mono text-[8px] font-bold text-slate-950">
              {taskCount}
            </span>
          )}
        </button>

        {/* Signature User/OS Badge */}
        <button
          type="button"
          onClick={onToggleRadial}
          title="UprizeOS Quick Menu (Alt+Space)"
          className="flex h-[24px] items-center justify-center rounded-md border border-white/[0.12] bg-white/[0.06] px-1.5 font-mono text-[10px] font-semibold tracking-wider text-slate-100 transition hover:border-white/[0.22] hover:bg-white/[0.10]"
        >
          UP
        </button>
      </div>
    </header>
  )
}

export default WaybarTopBar
