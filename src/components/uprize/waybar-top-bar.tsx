'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   WAYBAR TOP BAR — 1:1 Visual & Ergonomic Parity with Native awnix Waybar

   Mirrors the native Hyprland Waybar geometry, pill capsules, and controls:
     LEFT:   [▲ uprizeos]  📁 ⌨ 🌐  [1][2][3][4] +  [⊞ Workspace ▾]  • open windows
     CENTER: Sat 12 Dec  23:22
     RIGHT:  [👁 🎤 🔊]  [🤖 1/24 · 55% · 🛡]  [📶 ▤ ◈ 🧭]  🔔  [UP]
   ═══════════════════════════════════════════════════════════════════════════ */

import { useState } from 'react'
import {
  Activity,
  Bell,
  Bot,
  ChevronDown,
  Compass,
  Download,
  Eye,
  EyeOff,
  Folder,
  Globe,
  Layers,
  LayoutGrid,
  Mic,
  MicOff,
  Plus,
  ShieldCheck,
  Sparkles,
  Terminal,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react'

export type UprizeWorkspaceId = 1 | 2 | 3 | 4
export type UprizeShellMode = 'zen' | 'workspace' | 'power'

export interface WaybarWindowTab {
  id: string
  title: string
  kind: 'os' | 'ai'
  focused: boolean
  minimized: boolean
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
}: WaybarTopBarProps) {
  const [sysOpen, setSysOpen] = useState(false)
  const [modeOpen, setModeOpen] = useState(false)

  const modeLabel =
    shellMode === 'zen' ? 'Zen' : shellMode === 'power' ? 'Power' : 'Workspace'

  return (
    <header
      data-os-hit=""
      className="fixed inset-x-0 top-0 z-[50] flex h-[34px] items-center justify-between border-b border-white/[0.07] bg-[#05070C]/94 px-2 font-mono text-[11px] text-slate-200 backdrop-blur-xl"
    >
      {/* ── LEFT WAYBAR CLUSTER ── */}
      <div className="flex min-w-0 items-center gap-1.5">
        {/* Glowing Brand Pill (`▲ uprizeos`) */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setModeOpen(false)
              setSysOpen((v) => !v)
            }}
            className="flex h-[24px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold tracking-tight transition hover:brightness-110"
            style={{
              borderColor: `${accentHex}55`,
              backgroundColor: `${accentHex}14`,
              color: accentHex,
            }}
            title="UprizeOS System Menu"
          >
            <span>▲</span>
            <span>uprizeos</span>
          </button>

          {sysOpen && (
            <div className="absolute left-0 top-[30px] z-[65] w-56 rounded-xl border border-white/[0.12] bg-[#070B12]/96 p-1.5 shadow-2xl backdrop-blur-2xl">
              <div className="px-2 py-1 text-[9px] uppercase tracking-wider text-slate-500">
                UprizeOS Shell
              </div>
              <button
                type="button"
                onClick={() => {
                  setSysOpen(false)
                  onSpawnDynamicApp()
                }}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] text-emerald-300 hover:bg-emerald-500/12"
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

        {/* Waybar Quick OS Basic Launchers: Files · Terminal · Browser */}
        <div className="hidden items-center gap-0.5 sm:flex">
          <button
            type="button"
            onClick={onOpenFiles}
            title="Files (Alt+E)"
            className="flex h-[24px] w-[24px] items-center justify-center rounded-md text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
          >
            <Folder className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenTerminal}
            title="Terminal"
            className="flex h-[24px] w-[24px] items-center justify-center rounded-md text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
          >
            <Terminal className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenBrowser}
            title="Browser"
            className="flex h-[24px] w-[24px] items-center justify-center rounded-md text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
          >
            <Globe className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Waybar Numbered Workspaces: 1 [2] 3 4 + */}
        <div className="flex items-center gap-0.5 pl-0.5">
          {WORKSPACES.map((ws) => {
            const active = ws.id === workspace
            return (
              <button
                key={ws.id}
                type="button"
                onClick={() => onSelectWorkspace(ws.id)}
                title={ws.title}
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
            className="flex h-[24px] w-[22px] items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.08] hover:text-emerald-300"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Workspace Profile Pill (`[⊞ Workspace ▾]`) */}
        <div className="relative hidden shrink-0 md:block">
          <button
            type="button"
            onClick={() => {
              setSysOpen(false)
              setModeOpen((v) => !v)
            }}
            className="flex h-[24px] items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#111622] px-2 text-[11px] text-slate-200 transition hover:border-white/20 hover:text-white"
            title="Switch Zen / Workspace / Power Mode"
          >
            <LayoutGrid className="h-3 w-3 text-slate-400" />
            <span>{modeLabel}</span>
            <ChevronDown className="h-2.5 w-2.5 text-slate-500" />
          </button>
          {modeOpen && (
            <div className="absolute left-0 top-[30px] z-[65] w-44 rounded-xl border border-white/[0.12] bg-[#070B12]/96 p-1 shadow-2xl backdrop-blur-2xl">
              {(['zen', 'workspace', 'power'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    onSelectShellMode(m)
                    setModeOpen(false)
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] capitalize ${
                    m === shellMode
                      ? 'bg-white/[0.10] font-semibold text-white'
                      : 'text-slate-300 hover:bg-white/[0.06]'
                  }`}
                >
                  <span>{m}</span>
                  <span className="text-[9px] text-slate-500">
                    {m === 'zen' ? 'Clean' : m === 'power' ? 'Dense' : 'Default'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Waybar Open Window Tabs Strip (`• Browser  ✦ Budget Studio  +2`) */}
        {openWindows.length > 0 && (
          <div className="hidden min-w-0 max-w-[28vw] items-center gap-1 overflow-hidden pl-1 xl:flex">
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
      <div className="pointer-events-none absolute left-1/2 hidden -translate-x-1/2 items-center gap-2 lg:flex">
        {voiceListening ? (
          <span className="flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-3 py-0.5 text-[10px] font-semibold text-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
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
      <div className="flex shrink-0 items-center gap-1.5">
        {/* Capsule 1: Privacy / Voice Mic / Audio TTS (`[👁 🎤 🔊]`) */}
        <div
          className={`flex h-[24px] items-center gap-1.5 rounded-full border px-2 text-[10px] transition ${
            voiceListening
              ? 'border-emerald-400/50 bg-emerald-500/18 text-emerald-200'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          }`}
        >
          <button
            type="button"
            onClick={onToggleFieldOnly}
            title="Toggle Particle Sculpt View (Alt+S)"
            className="opacity-85 transition hover:opacity-100"
          >
            {fieldOnly ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={onToggleVoice}
            title={voiceListening ? 'Stop Voice Listening (Alt+V)' : 'Start Voice Control (Alt+V)'}
            className="flex items-center gap-1 font-semibold transition hover:brightness-125"
          >
            {voiceListening ? (
              <Mic className="h-3 w-3 animate-pulse text-emerald-300" />
            ) : (
              <MicOff className="h-3 w-3" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleTts}
            title={ttsEnabled ? 'Mute spoken replies' : 'Enable spoken replies'}
            className="flex items-center gap-0.5 opacity-90 transition hover:opacity-100"
          >
            {ttsEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3 opacity-60" />}
            <span className="hidden sm:inline">{voiceListening ? 'ON' : ttsEnabled ? 'TTS' : 'MUTE'}</span>
          </button>
        </div>

        {/* Capsule 2: Live Agents Working + Compute + Shield (`[🤖 1/24 · 55% · 🛡]`) */}
        <button
          type="button"
          onClick={() => onSelectWorkspace(2)}
          title="Live BeadSpace — Agents Working (Workspace 2)"
          className="hidden h-[24px] items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 text-[10px] font-semibold text-amber-300 transition hover:border-amber-300/55 hover:bg-amber-500/18 sm:flex"
        >
          <Activity className="h-3 w-3 text-amber-300" />
          <span>
            {activeAgentsCount}/{totalBeadsCount}
          </span>
          <span className="text-amber-200/75">{computePct}%</span>
          <ShieldCheck className="h-3 w-3 text-amber-300/90" />
        </button>

        {/* Capsule 3: Network + Rolodex + Copilot + Radial (`[📶 ▤ ◈ 🧭]`) — hidden on narrow phones where bottom nav already exposes them */}
        <div className="hidden h-[24px] items-center gap-1 rounded-full border border-white/[0.10] bg-[#101521] px-2 text-slate-300 sm:flex">
          <Wifi className="hidden h-3 w-3 text-emerald-400 md:block" />
          <button
            type="button"
            onClick={onToggleRolodex}
            title="3D Rolodex (Alt+R)"
            className={`rounded p-0.5 transition ${
              rolodexOpen ? 'text-amber-300' : 'hover:text-white'
            }`}
          >
            <Layers className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onToggleCopilot}
            title="Copilot Drawer (Alt+C)"
            className={`rounded p-0.5 transition ${
              copilotOpen ? 'text-sky-300' : 'hover:text-white'
            }`}
          >
            <Bot className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onToggleRadial}
            title="Radial Quick Menu (Alt+Space)"
            className={`rounded p-0.5 transition ${
              radialOpen ? 'text-emerald-300' : 'hover:text-white'
            }`}
          >
            <Compass className="h-3 w-3" />
          </button>
        </div>

        {/* Self-Service Download / Orientation / OccupySaaS Pill */}
        <button
          type="button"
          onClick={() => onOpenOnboarding('download')}
          title="Orientation, Self-Service Download & OccupySaaS Dev Connect (Alt+O)"
          className="flex h-[24px] items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 text-[10px] font-semibold text-emerald-200 transition hover:border-emerald-300/65 hover:bg-emerald-500/22"
        >
          <Download className="h-3 w-3 text-emerald-300" />
          <span className="hidden sm:inline">Setup</span>
        </button>

        {/* Notification / Quick Task Bell */}
        <button
          type="button"
          onClick={onOpenTaskDrawer}
          title="Quick Tasks & Alerts (Alt+T)"
          className="relative flex h-[24px] w-[24px] items-center justify-center rounded-md text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
        >
          <Bell className="h-3.5 w-3.5" />
          {taskCount > 0 && (
            <span className="absolute right-0.5 top-0.5 flex h-3 min-w-[12px] items-center justify-center rounded-full bg-emerald-400 px-0.5 text-[8px] font-bold text-slate-950">
              {taskCount}
            </span>
          )}
        </button>

        {/* Waybar Signature User/OS Badge (`UP`, matching native `[TP]` pill) */}
        <button
          type="button"
          onClick={onToggleRadial}
          title="UprizeOS Quick Menu (Alt+Space)"
          className="flex h-[24px] items-center justify-center rounded-md border border-violet-400/45 bg-violet-500/25 px-1.5 text-[10px] font-bold tracking-wider text-violet-100 transition hover:bg-violet-500/35"
        >
          UP
        </button>
      </div>
    </header>
  )
}

export default WaybarTopBar
