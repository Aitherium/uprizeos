'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   OS TASKBAR + 2-AXIS ADAPTIVE ACTION BAR — Unified UprizeOS Bottom Dock

   Fuses the REAL Living OS Taskbar (Start/Radial button + Open Windows Tray
   with live focus/minimize/close) with the 2-Axis Adaptive Action Bar:
     • Horizontal flip (`[` / `]` or swipe):
         RING · WINDOW · AGENTS · ROLODEX · COPILOT
     • Vertical flip (`PgUp` / `PgDn` or wheel):
         Context sub-decks inside the active lane
     • Zero dead slots — every F1–F10 key stays live and context-locked
   ═══════════════════════════════════════════════════════════════════════════ */

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, X } from 'lucide-react'

export type ActionBarLane =
  | 'ring'
  | 'window'
  | 'agents'
  | 'enterprise'
  | 'xr'
  | 'context'
  | 'rolodex'
  | 'copilot'

export const ACTION_BAR_LANES: readonly {
  id: ActionBarLane
  label: string
  accent: string
}[] = [
  { id: 'ring', label: 'RING', accent: '#10B981' },
  { id: 'window', label: 'WINDOW', accent: '#00E5FF' },
  { id: 'agents', label: 'AGENTS', accent: '#A78BFA' },
  { id: 'enterprise', label: 'ENTERPRISE', accent: '#10B981' },
  { id: 'xr', label: 'XR', accent: '#00E5FF' },
  { id: 'context', label: 'CONTEXT', accent: '#22D3EE' },
  { id: 'rolodex', label: 'ROLODEX', accent: '#FACC15' },
  { id: 'copilot', label: 'COPILOT', accent: '#38BDF8' },
]

export interface AdaptiveSlot {
  key: string
  id: string
  icon: string
  label: string
  hint: string
  accent: string
  highlight?: boolean
  onRun: () => void
}

export interface TaskbarWindowChip {
  appId: string
  title: string
  minimized: boolean
  focused: boolean
  kind?: 'os' | 'ai'
}

export interface AdaptiveActionBarContextBadge {
  windowLabel: string
  privacyLabel: string
  sensitive: boolean
  frozen: boolean
  stepsCount: number
  onSelectContextLane: () => void
}

export interface AdaptiveActionBarQuotaBadge {
  label: string
  title: string
  onOpenBackends: () => void
}

export interface AdaptiveActionBarProps {
  brandGlyph: string
  lane: ActionBarLane
  laneTitle: string
  subDeckLabel: string
  subDeckIndex: number
  subDeckCount: number
  accentHex: string
  slots: readonly AdaptiveSlot[]
  openWindows: readonly TaskbarWindowChip[]
  contextBadge?: AdaptiveActionBarContextBadge
  quotaBadge?: AdaptiveActionBarQuotaBadge
  onOpenRadial: () => void
  onFocusWindow: (appId: string) => void
  onCloseWindow: (appId: string) => void
  onFlipHorizontal: (delta: -1 | 1) => void
  onSelectLane: (lane: ActionBarLane) => void
  onFlipVertical: (delta: -1 | 1) => void
}

export function AdaptiveActionBar({
  brandGlyph,
  lane,
  laneTitle,
  subDeckLabel,
  subDeckIndex,
  subDeckCount,
  accentHex,
  slots,
  openWindows,
  contextBadge,
  quotaBadge,
  onOpenRadial,
  onFocusWindow,
  onCloseWindow,
  onFlipHorizontal,
  onSelectLane,
  onFlipVertical,
}: AdaptiveActionBarProps) {
  const laneMeta = ACTION_BAR_LANES.find((l) => l.id === lane) ?? ACTION_BAR_LANES[0]
  const barAccent = lane === 'ring' ? accentHex : laneMeta.accent

  return (
    <footer
      data-os-hit=""
      onWheel={(e) => {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 14) {
          e.preventDefault()
          onFlipHorizontal(e.deltaX > 0 ? 1 : -1)
        } else if (Math.abs(e.deltaY) > 14) {
          e.preventDefault()
          onFlipVertical(e.deltaY > 0 ? 1 : -1)
        }
      }}
      className="pointer-events-auto fixed inset-x-0 bottom-0 z-[40] flex h-[62px] items-center gap-1.5 overflow-hidden border-t bg-[#06090F]/92 px-2 backdrop-blur-2xl"
      style={{ borderColor: `${barAccent}35` }}
    >
      {/* Real OS Start / Radial Launcher Button */}
      <button
        type="button"
        onClick={onOpenRadial}
        title="UprizeOS Radial Launcher (Alt+Space)"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-base font-bold transition hover:brightness-110"
        style={{
          borderColor: `${accentHex}55`,
          backgroundColor: `${accentHex}1c`,
          color: accentHex,
        }}
      >
        {brandGlyph}
      </button>

      {/* Running OS Windows Tray (appears whenever OS windows are open) */}
      {openWindows.length > 0 && (
        <div className="flex max-w-[280px] shrink-0 items-center gap-1 overflow-x-auto border-r border-white/[0.08] pr-2">
          {openWindows.map((win) => (
            <div
              key={win.appId}
              className={`group flex h-10 max-w-[126px] shrink-0 items-center gap-1.5 rounded-xl border px-2 text-xs transition ${
                win.focused && !win.minimized
                  ? 'border-white/25 bg-white/[0.11] text-white'
                  : win.minimized
                    ? 'border-white/[0.06] bg-black/40 text-slate-500'
                    : 'border-white/[0.09] bg-white/[0.04] text-slate-300 hover:text-white'
              }`}
              style={
                win.focused && !win.minimized
                  ? { boxShadow: `inset 0 -2px 0 ${accentHex}` }
                  : undefined
              }
            >
                <button
                  type="button"
                  onClick={() => onFocusWindow(win.appId)}
                  className="flex items-center gap-1 truncate text-[11px] font-medium"
                  title={win.minimized ? `Restore ${win.title}` : `Focus / Minimize ${win.title}`}
                >
                  {win.kind === 'ai' && <span style={{ color: accentHex }}>✦</span>}
                  <span className="truncate">{win.title}</span>
                </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onCloseWindow(win.appId)
                }}
                title={`Close ${win.title}`}
                className="rounded p-0.5 text-slate-500 opacity-60 hover:bg-white/10 hover:text-rose-300 group-hover:opacity-100"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 2-Axis Adaptive Context Switcher (Horizontal Lane + Vertical Sub-Deck) */}
      <div className="flex h-11 shrink-0 items-center gap-0.5 rounded-xl border border-white/[0.09] bg-black/50 px-1">
        <button
          type="button"
          onClick={() => onFlipHorizontal(-1)}
          title="Previous context lane ([)"
          className="rounded-lg p-1 text-slate-400 transition hover:bg-white/[0.08] hover:text-white"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <div className="flex min-w-[88px] flex-col items-center justify-center px-0.5">
          <span className="max-w-[92px] truncate font-mono text-[10px] font-bold tracking-wider" style={{ color: barAccent }}>
            {laneTitle}
          </span>
          <span className="font-mono text-[9px] text-slate-400">
            {subDeckLabel} {subDeckIndex + 1}/{subDeckCount}
          </span>
          <div className="mt-0.5 flex items-center gap-1">
            {ACTION_BAR_LANES.map((l) => {
              const active = l.id === lane
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onSelectLane(l.id)}
                  title={`Switch bar to ${l.label}`}
                  className="h-1 rounded-full transition-all"
                  style={{
                    width: active ? 12 : 4,
                    backgroundColor: active ? barAccent : 'rgba(255,255,255,0.2)',
                  }}
                />
              )
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onFlipHorizontal(1)}
          title="Next context lane (])"
          className="rounded-lg p-1 text-slate-400 transition hover:bg-white/[0.08] hover:text-white"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <span className="mx-0.5 h-7 w-px bg-white/[0.08]" />

        <div className="flex flex-col items-center justify-between">
          <button
            type="button"
            onClick={() => onFlipVertical(-1)}
            title="Previous vertical deck (PageUp)"
            className="rounded p-0.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
          >
            <ChevronUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onFlipVertical(1)}
            title="Next vertical deck (PageDown)"
            className="rounded p-0.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* 10 Live Context-Locked F1–F10 Action Slots (single clean horizontal row — zero vertical spillover) */}
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overflow-y-hidden">
        {slots.slice(0, 10).map((slot) => (
          <button
            key={`${slot.key}_${slot.id}`}
            type="button"
            onClick={slot.onRun}
            title={`${slot.label} — ${slot.hint} (${slot.key})`}
            style={
              slot.highlight
                ? { borderColor: `${slot.accent}55`, backgroundColor: `${slot.accent}16` }
                : undefined
            }
            className="group flex h-11 min-w-[82px] flex-1 flex-col justify-between rounded-xl border border-white/[0.08] bg-black/50 px-2 py-1 text-left transition duration-150 hover:border-white/30 hover:bg-white/[0.09]"
          >
            <div className="flex w-full items-center justify-between font-mono text-[9px]">
              <span className="text-slate-500 group-hover:text-slate-300">{slot.key}</span>
              <span style={{ color: slot.accent }}>{slot.icon}</span>
            </div>
            <span className="w-full truncate text-[11px] font-medium text-slate-100">{slot.label}</span>
          </button>
        ))}
      </div>

      {/* Compact Bounded Context & Quota Telemetry Pills (1080p/1280p safe) */}
      {(contextBadge || quotaBadge) && (
        <div className="hidden shrink-0 items-center gap-1 border-l border-white/[0.08] pl-1.5 xl:flex">
          {contextBadge && (
            <button
              type="button"
              data-uprize-context-pill="true"
              onClick={contextBadge.onSelectContextLane}
              title={`Bounded Context (${contextBadge.privacyLabel}) · ${contextBadge.stepsCount}/6 steps${contextBadge.frozen ? ' · PINNED' : ''}`}
              className={`flex h-9 max-w-[132px] flex-col justify-center rounded-xl border px-2 text-left font-mono transition ${
                contextBadge.sensitive
                  ? 'border-amber-400/45 bg-amber-500/12 text-amber-200'
                  : contextBadge.frozen
                    ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                    : 'border-white/[0.09] bg-black/50 text-slate-300 hover:border-cyan-400/40'
              }`}
            >
              <span className="truncate text-[9px] font-bold uppercase tracking-wider">
                {contextBadge.frozen ? '📌 PIN' : contextBadge.sensitive ? '🛡 REDACT' : '◎ CTX'} · {contextBadge.stepsCount}/6
              </span>
              <span className="truncate text-[9.5px] text-slate-400">{contextBadge.windowLabel}</span>
            </button>
          )}
          {quotaBadge && (
            <button
              type="button"
              data-uprize-quota-pill="true"
              onClick={quotaBadge.onOpenBackends}
              title={quotaBadge.title}
              className="flex h-9 items-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-2 font-mono text-[10px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
            >
              {quotaBadge.label}
            </button>
          )}
        </div>
      )}
    </footer>
  )
}

export default AdaptiveActionBar
