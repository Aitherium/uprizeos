'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   OS TASKBAR + 2-AXIS ADAPTIVE ACTION BAR — Unified UprizeOS Bottom Dock

   Fuses the REAL Living OS Taskbar (Launcher button + Open/Minimized
   Windows Tray with 1-click restore) with the Usage-Learning Adaptive Action Bar:
     • Tracks per-tier & per-workspace usage in localStorage (`aither_adaptive_bar_v1`)
     • Surfaces Pinned + Frequent items dynamically right inside the dock
     • Exposes clear ✦ Adaptive ON/OFF + Pin/Unpin + Reset Learned controls
     • Horizontal flip (`[` / `]` or swipe) & Vertical flip (`PgUp` / `PgDn`)
   ═══════════════════════════════════════════════════════════════════════════ */

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Pin, RotateCcw, Sparkles, X } from 'lucide-react'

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
  { id: 'ring', label: 'RING', accent: '#38BDF8' },
  { id: 'window', label: 'WINDOW', accent: '#38BDF8' },
  { id: 'agents', label: 'AGENTS', accent: '#A78BFA' },
  { id: 'enterprise', label: 'ENTERPRISE', accent: '#38BDF8' },
  { id: 'xr', label: 'XR', accent: '#38BDF8' },
  { id: 'context', label: 'CONTEXT', accent: '#38BDF8' },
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

export interface AdaptiveShortcutControlItem {
  id: string
  label: string
  icon: string
  hint: string
  accent: string
  count: number
  pinned: boolean
  onRun: () => void
  onTogglePin: () => void
}

export interface AdaptiveLearningControls {
  enabled: boolean
  popoverOpen: boolean
  scopeLabel: string
  items: readonly AdaptiveShortcutControlItem[]
  onTogglePopover: () => void
  onToggleEnabled: (next: boolean) => void
  onResetLearned: () => void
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
  showWindowStripAttr?: boolean
  embeddedMode?: boolean
  adaptiveControls?: AdaptiveLearningControls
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
  showWindowStripAttr = false,
  embeddedMode = false,
  adaptiveControls,
  onOpenRadial,
  onFocusWindow,
  onCloseWindow,
  onFlipHorizontal,
  onSelectLane,
  onFlipVertical,
}: AdaptiveActionBarProps) {
  const laneMeta = ACTION_BAR_LANES.find((l) => l.id === lane) ?? ACTION_BAR_LANES[0]
  const barAccent = lane === 'ring' ? accentHex : laneMeta.accent
  const topAdaptiveItems = adaptiveControls ? adaptiveControls.items.slice(0, embeddedMode ? 5 : 6) : []

  return (
    <footer
      data-os-hit=""
      data-adaptive-bar="true"
      onWheel={(e) => {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 14) {
          e.preventDefault()
          onFlipHorizontal(e.deltaX > 0 ? 1 : -1)
        } else if (Math.abs(e.deltaY) > 14) {
          e.preventDefault()
          onFlipVertical(e.deltaY > 0 ? 1 : -1)
        }
      }}
      className={`pointer-events-auto fixed inset-x-0 bottom-0 z-[44] flex items-center gap-1.5 border-t bg-[#07080B]/94 px-2.5 backdrop-blur-2xl ${
        embeddedMode ? 'h-[52px]' : 'h-[60px]'
      }`}
      style={{ borderColor: `${barAccent}38` }}
    >
      {/* Real OS Launcher Button */}
      <button
        type="button"
        onClick={onOpenRadial}
        title="OS Launcher (Alt+Space)"
        className={`flex shrink-0 items-center justify-center rounded-xl border font-bold transition hover:brightness-110 ${
          embeddedMode ? 'h-8 w-8 text-sm' : 'h-10 w-10 text-base'
        }`}
        style={{
          borderColor: `${accentHex}55`,
          backgroundColor: `${accentHex}1c`,
          color: accentHex,
        }}
      >
        {brandGlyph}
      </button>

      {/* Running & Minimized OS Windows Tray (1-click Focus / Restore / Close) */}
      {openWindows.length > 0 && (
        <div
          {...(showWindowStripAttr ? { 'data-uprize-window-strip': 'true' } : {})}
          className="flex max-w-[290px] shrink-0 items-center gap-1 overflow-x-auto border-r border-white/[0.08] pr-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {openWindows.map((win) => (
            <div
              key={win.appId}
              className={`group flex shrink-0 items-center gap-1 rounded-xl border px-2 text-xs transition ${
                embeddedMode ? 'h-8 max-w-[132px]' : 'h-10 max-w-[146px]'
              } ${
                win.focused && !win.minimized
                  ? 'border-[#38BDF8]/60 bg-[#38BDF8]/16 text-white'
                  : win.minimized
                    ? 'border-dashed border-[#38BDF8]/40 bg-[#0C0E14] text-slate-300'
                    : 'border-[#1E2330] bg-[#11141B] text-slate-200 hover:text-white'
              }`}
              style={
                win.focused && !win.minimized
                  ? { boxShadow: `inset 0 -2px 0 ${accentHex}` }
                  : undefined
              }
            >
              <button
                type="button"
                data-window-pill={win.appId}
                aria-pressed={Boolean(win.focused && !win.minimized)}
                onClick={() => onFocusWindow(win.appId)}
                className="flex min-w-0 items-center gap-1 truncate text-[11px] font-medium"
                title={win.minimized ? `Restore ${win.title}` : `Focus / Minimize ${win.title}`}
              >
                {win.kind === 'ai' && <span style={{ color: accentHex }}>✦</span>}
                <span className="truncate">{win.title}</span>
                {win.minimized && (
                  <span className="rounded bg-[#38BDF8]/18 px-1 py-0.2 font-mono text-[8.5px] uppercase text-[#38BDF8]">
                    Min
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onCloseWindow(win.appId)
                }}
                aria-label={`Close ${win.title}`}
                title={`Close ${win.title}`}
                className="rounded p-0.5 text-slate-500 opacity-75 hover:bg-white/10 hover:text-rose-300 group-hover:opacity-100"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Adaptive Ranked Frequent + Pinned Shortcuts (when Adaptive learning controls are wired) */}
      {adaptiveControls && topAdaptiveItems.length > 0 && (
        <div
          className={`flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            embeddedMode ? 'flex-1' : 'max-w-[440px] shrink-0 border-r border-white/[0.08] pr-2'
          }`}
        >
          {topAdaptiveItems.map((item) => (
            <button
              key={item.id}
              type="button"
              data-adaptive-item={item.id}
              onClick={item.onRun}
              title={`${item.label} — ${item.hint}${item.pinned ? ' · Pinned' : item.count > 0 ? ` · Used ${item.count}×` : ''}`}
              className={`group flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 transition ${
                embeddedMode ? 'h-8' : 'h-10'
              } ${
                item.pinned
                  ? 'border-[#38BDF8]/50 bg-[#38BDF8]/12 text-white'
                  : 'border-[#1E2330] bg-[#11141B]/90 text-slate-200 hover:border-[#38BDF8]/45 hover:text-white'
              }`}
            >
              <span className="text-[11px]" style={{ color: item.accent }}>
                {item.icon}
              </span>
              <span className="whitespace-nowrap text-[11px] font-medium">{item.label}</span>
              {item.pinned ? (
                <Pin className="h-2.5 w-2.5 text-[#38BDF8]" />
              ) : item.count > 0 ? (
                <span className="rounded bg-[#38BDF8]/15 px-1 font-mono text-[9px] text-[#38BDF8]">
                  {item.count}×
                </span>
              ) : null}
            </button>
          ))}
        </div>
      )}

      {/* 2-Axis Adaptive Context Switcher + F1-F10 Context Slots */}
      {!embeddedMode && (
        <>
          <div className="hidden h-11 shrink-0 items-center gap-0.5 rounded-xl border border-white/[0.09] bg-black/50 px-1 lg:flex">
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

          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                className="group flex h-11 min-w-[78px] flex-1 flex-col justify-between rounded-xl border border-white/[0.08] bg-black/50 px-2 py-1 text-left transition duration-150 hover:border-white/30 hover:bg-white/[0.09]"
              >
                <div className="flex w-full items-center justify-between font-mono text-[9px]">
                  <span className="text-slate-500 group-hover:text-slate-300">{slot.key}</span>
                  <span style={{ color: slot.accent }}>{slot.icon}</span>
                </div>
                <span className="w-full truncate text-[11px] font-medium text-slate-100">{slot.label}</span>
              </button>
            ))}
          </div>
        </>
      )}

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
                    ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                    : 'border-white/[0.09] bg-black/50 text-slate-300 hover:border-sky-400/40'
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
              className="flex h-9 items-center rounded-xl border border-sky-400/30 bg-sky-500/10 px-2 font-mono text-[10px] font-semibold text-sky-200 transition hover:bg-sky-500/20"
            >
              {quotaBadge.label}
            </button>
          )}
        </div>
      )}

      {/* Explicit ✦ Adaptive Bar Toggle & Popover */}
      {adaptiveControls && (
        <div className="relative ml-auto shrink-0">
          <button
            type="button"
            data-adaptive-toggle="true"
            aria-expanded={adaptiveControls.popoverOpen}
            onClick={adaptiveControls.onTogglePopover}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 font-mono text-[10px] font-semibold transition ${
              embeddedMode ? 'h-8' : 'h-9'
            } ${
              adaptiveControls.popoverOpen
                ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-white'
                : 'border-[#38BDF8]/40 bg-[#38BDF8]/12 text-[#38BDF8] hover:bg-[#38BDF8]/20'
            }`}
            title="Configure Adaptive Action Bar (learning, pins, ON/OFF)"
          >
            <Sparkles className="h-3 w-3" />
            <span>Adaptive</span>
          </button>

          {adaptiveControls.popoverOpen && (
            <div
              data-adaptive-popover="true"
              className="absolute bottom-full right-0 z-[85] mb-2 w-80 overflow-hidden rounded-xl border border-[#38BDF8]/35 bg-[#0C0E14] shadow-[0_20px_60px_rgba(0,0,0,0.85)]"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#1E2330] bg-[#11141B] px-3 py-2">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#E4E8F0]">
                    <Sparkles className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>Adaptive Action Bar</span>
                  </div>
                  <div className="font-mono text-[9.5px] text-slate-400">{adaptiveControls.scopeLabel}</div>
                </div>
                <button
                  type="button"
                  onClick={() => adaptiveControls.onToggleEnabled(!adaptiveControls.enabled)}
                  className={`rounded-lg border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                    adaptiveControls.enabled
                      ? 'border-[#38BDF8]/55 bg-[#38BDF8]/20 text-[#38BDF8]'
                      : 'border-[#1E2330] bg-[#0C0E14] text-slate-400'
                  }`}
                >
                  {adaptiveControls.enabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="max-h-60 space-y-1 overflow-y-auto p-2">
                {adaptiveControls.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#1E2330] bg-[#11141B]/80 px-2.5 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={item.onRun}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className="text-xs" style={{ color: item.accent }}>
                        {item.icon}
                      </span>
                      <span className="truncate text-[11px] font-medium text-[#E4E8F0]">{item.label}</span>
                      {item.pinned ? (
                        <span className="shrink-0 rounded bg-[#38BDF8]/18 px-1.5 py-0.2 font-mono text-[9px] text-[#38BDF8]">
                          Pinned
                        </span>
                      ) : item.count > 0 ? (
                        <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.2 font-mono text-[9px] text-slate-300">
                          Frequent · {item.count}×
                        </span>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      data-adaptive-pin={item.id}
                      onClick={item.onTogglePin}
                      title={item.pinned ? `Unpin ${item.label}` : `Pin ${item.label}`}
                      className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-[9.5px] transition ${
                        item.pinned
                          ? 'border-[#38BDF8]/50 bg-[#38BDF8]/20 text-[#38BDF8]'
                          : 'border-[#1E2330] bg-[#0C0E14] text-slate-400 hover:text-white'
                      }`}
                    >
                      {item.pinned ? 'Unpin' : 'Pin'}
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#1E2330] bg-[#07080B] px-3 py-2 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={adaptiveControls.onResetLearned}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-[#E4E8F0]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset Learned</span>
                </button>
                <button
                  type="button"
                  onClick={adaptiveControls.onTogglePopover}
                  className="rounded border border-[#1E2330] bg-[#11141B] px-2 py-0.5 text-slate-300 hover:text-white"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </footer>
  )
}

export default AdaptiveActionBar
