'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   OS TASKBAR + 2-AXIS ADAPTIVE ACTION BAR — Unified UprizeOS Bottom Dock

   Fuses the Living OS Taskbar (Launcher button + Open/Minimized Windows Tray
   with 1-click restore) with the Usage-Learning Adaptive Action Bar:
     • Tracks per-tier & per-workspace usage in localStorage (`aither_adaptive_bar_v1`)
     • Surfaces Pinned + Frequent items dynamically right inside the dock
     • Exposes clear Adaptive ON/OFF + Pin/Unpin + Reset Learned controls
     • Horizontal flip (`[` / `]` or swipe) & Vertical flip (`PgUp` / `PgDn`)
   ═══════════════════════════════════════════════════════════════════════════ */

import { memo, useEffect } from 'react'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDot,
  Pin,
  RotateCcw,
  Shield,
  Sparkles,
  X,
} from 'lucide-react'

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
  { id: 'enterprise', label: 'ENTERPRISE', accent: '#34D399' },
  { id: 'xr', label: 'XR', accent: '#38BDF8' },
  { id: 'context', label: 'CONTEXT', accent: '#38BDF8' },
  { id: 'rolodex', label: 'ROLODEX', accent: '#F5A642' },
  { id: 'copilot', label: 'COPILOT', accent: '#38BDF8' },
]

export function getAvailableActionBarLanes(hasActiveWindow: boolean) {
  return hasActiveWindow
    ? ACTION_BAR_LANES
    : ACTION_BAR_LANES.filter((l) => l.id !== 'window')
}

export function computeNextActionBarLane(
  current: ActionBarLane,
  delta: -1 | 1,
  hasActiveWindow: boolean,
): ActionBarLane {
  const lanes = getAvailableActionBarLanes(hasActiveWindow)
  if (lanes.length === 0) return 'ring'
  const idx = lanes.findIndex((l) => l.id === current)
  if (idx >= 0) {
    return lanes[(idx + delta + lanes.length) % lanes.length].id
  }
  // If current lane was 'window' while !hasActiveWindow, step past its slot cleanly
  const fullIdx = ACTION_BAR_LANES.findIndex((l) => l.id === current)
  if (fullIdx >= 0) {
    const n = ACTION_BAR_LANES.length
    for (let step = 1; step <= n; step++) {
      const candidate = ACTION_BAR_LANES[(fullIdx + delta * step + n) % n].id
      if (lanes.some((l) => l.id === candidate)) return candidate
    }
  }
  return lanes[0].id
}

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
  hasActiveWindow?: boolean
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

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/75 focus-visible:ring-offset-1 focus-visible:ring-offset-[#07080b]'

const TACTILE_TRANSITION =
  'transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none'

/**
 * Isolated listener component mounted only while the Adaptive popover is open.
 * Keeps AdaptiveActionBar hook-free for direct-invocation unit tests while
 * guaranteeing global Escape and outside-click dismissal in the live shell.
 */
function AdaptivePopoverDismissGuard({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    }
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (
        target.closest('[data-adaptive-popover="true"]') ||
        target.closest('[data-adaptive-toggle="true"]')
      ) {
        return
      }
      onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [onClose])
  return null
}

const AdaptivePopoverPanel = memo(function AdaptivePopoverPanelImpl({
  adaptiveControls,
}: {
  adaptiveControls: AdaptiveLearningControls
}) {
  return (
    <>
      <AdaptivePopoverDismissGuard onClose={adaptiveControls.onTogglePopover} />
      <div
        data-adaptive-popover="true"
        role="dialog"
        aria-label="Adaptive Action Bar Settings"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            adaptiveControls.onTogglePopover()
          }
        }}
        style={{
          background: 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 96%, transparent)',
          borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
          boxShadow:
            'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 24px 64px rgba(0, 0, 0, 0.84)',
          contain: 'layout paint',
        }}
        className="absolute bottom-full right-0 z-[85] mb-2 w-80 overflow-hidden rounded-[12px] border backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-white/[0.025] px-3 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#f1f5f9]">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#38bdf8]" strokeWidth={1.7} />
              <span className="truncate">Adaptive Action Bar</span>
            </div>
            <div className="truncate font-mono text-[9.5px] text-[#94a3b8]">
              {adaptiveControls.scopeLabel}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={adaptiveControls.enabled}
            aria-label="Toggle adaptive shortcut learning"
            onClick={() => adaptiveControls.onToggleEnabled(!adaptiveControls.enabled)}
            className={`shrink-0 rounded-[8px] border px-2.5 py-1 font-mono text-[10px] font-semibold ${TACTILE_TRANSITION} ${FOCUS_RING} ${
              adaptiveControls.enabled
                ? 'border-[#38bdf8]/55 bg-[#38bdf8]/18 text-[#38bdf8]'
                : 'border-white/[0.09] bg-white/[0.03] text-[#94a3b8] hover:border-white/[0.18] hover:text-[#f1f5f9]'
            }`}
          >
            {adaptiveControls.enabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="max-h-64 space-y-1 overflow-y-auto p-2">
          {adaptiveControls.items.length === 0 ? (
            <div className="rounded-[8px] border border-white/[0.06] bg-white/[0.02] px-3 py-4 text-center text-[11px] text-[#94a3b8]">
              Launch apps or tools to surface frequent shortcuts here.
            </div>
          ) : (
            adaptiveControls.items.map((item) => (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-2 rounded-[8px] border border-white/[0.07] bg-white/[0.025] px-2.5 py-1.5 ${TACTILE_TRANSITION} hover:border-white/[0.16] hover:bg-white/[0.05]`}
              >
                <button
                  type="button"
                  onClick={item.onRun}
                  title={`${item.label} — ${item.hint}`}
                  className={`flex min-w-0 flex-1 items-center gap-2 rounded-[6px] text-left ${FOCUS_RING}`}
                >
                  <span className="shrink-0 text-xs" style={{ color: item.accent }}>
                    {item.icon}
                  </span>
                  <span className="truncate text-[11px] font-medium text-[#f1f5f9]">
                    {item.label}
                  </span>
                  {item.pinned ? (
                    <span className="shrink-0 rounded-[6px] bg-[#38bdf8]/16 px-1.5 py-px font-mono text-[9px] text-[#38bdf8]">
                      Pinned
                    </span>
                  ) : item.count > 0 ? (
                    <span className="shrink-0 rounded-[6px] bg-white/[0.06] px-1.5 py-px font-mono text-[9px] tabular-nums text-[#94a3b8]">
                      Frequent · {item.count}×
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  data-adaptive-pin={item.id}
                  onClick={item.onTogglePin}
                  aria-pressed={item.pinned}
                  title={item.pinned ? `Unpin ${item.label}` : `Pin ${item.label}`}
                  className={`shrink-0 rounded-[6px] border px-2 py-0.5 font-mono text-[9.5px] ${TACTILE_TRANSITION} ${FOCUS_RING} ${
                    item.pinned
                      ? 'border-[#38bdf8]/45 bg-[#38bdf8]/16 text-[#38bdf8] hover:bg-[#38bdf8]/24'
                      : 'border-white/[0.09] bg-white/[0.025] text-[#94a3b8] hover:border-white/[0.18] hover:text-[#f1f5f9]'
                  }`}
                >
                  {item.pinned ? 'Unpin' : 'Pin'}
                </button>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] bg-white/[0.02] px-3 py-2 font-mono text-[10px]">
          <button
            type="button"
            onClick={adaptiveControls.onResetLearned}
            className={`inline-flex items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-[#94a3b8] ${TACTILE_TRANSITION} hover:bg-white/[0.06] hover:text-[#f1f5f9] ${FOCUS_RING}`}
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset Learned</span>
          </button>
          <button
            type="button"
            onClick={adaptiveControls.onTogglePopover}
            className={`rounded-[8px] border border-white/[0.10] bg-white/[0.04] px-2.5 py-0.5 text-[#f1f5f9] ${TACTILE_TRANSITION} hover:border-white/[0.20] hover:bg-white/[0.08] ${FOCUS_RING}`}
          >
            Done
          </button>
        </div>
      </div>
    </>
  )
})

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
  hasActiveWindow,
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
  const effectiveHasActiveWindow =
    typeof hasActiveWindow === 'boolean' ? hasActiveWindow : true
  const visibleLanes = getAvailableActionBarLanes(effectiveHasActiveWindow)

  return (
    <footer
      data-os-hit=""
      data-adaptive-bar="true"
      aria-label="Adaptive Action Bar and Taskbar"
      onWheel={(e) => {
        if (e.ctrlKey) return
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 14) {
          onFlipHorizontal(e.deltaX > 0 ? 1 : -1)
        } else if (Math.abs(e.deltaY) > 14) {
          onFlipVertical(e.deltaY > 0 ? 1 : -1)
        }
      }}
      className={`pointer-events-auto fixed inset-x-0 bottom-0 z-[44] flex items-center gap-1.5 border-t px-2.5 backdrop-blur-md ${
        embeddedMode ? 'h-[56px]' : 'h-[62px]'
      }`}
      style={{
        background: 'color-mix(in srgb, var(--dg-bg-deep, #07080b) 92%, transparent)',
        borderColor: 'var(--dg-glass-border, rgba(255, 255, 255, 0.09))',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 -12px 36px rgba(0, 0, 0, 0.48)',
        contain: 'layout style',
      }}
    >
      {/* OS Launcher Button — tactile Obsidian capsule without harsh brightness flash */}
      <button
        type="button"
        onClick={onOpenRadial}
        aria-label="Open Aither Radial Quick Menu (Alt+Space)"
        title="Aither Quick Menu (Alt+Space)"
        className={`flex shrink-0 items-center justify-center rounded-[12px] border font-bold ${TACTILE_TRANSITION} hover:-translate-y-[1px] hover:scale-[1.03] active:translate-y-0 active:scale-[0.96] ${FOCUS_RING} ${
          embeddedMode ? 'h-9 w-9 text-sm' : 'h-10 w-10 text-base'
        }`}
        style={{
          borderColor: `${accentHex}55`,
          backgroundColor: `${accentHex}18`,
          color: accentHex,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.14), 0 0 16px ${accentHex}18`,
        }}
      >
        {brandGlyph}
      </button>

      {/* Running & Minimized OS Windows Tray (1-click Focus / Restore / Close) */}
      {openWindows.length > 0 && (
        <div
          {...(showWindowStripAttr ? { 'data-uprize-window-strip': 'true' } : {})}
          role="group"
          aria-label="Open windows"
          className="flex max-w-[300px] shrink-0 items-center gap-1 overflow-x-auto border-r border-white/[0.08] py-0.5 pr-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {openWindows.map((win) => {
            const isFocused = Boolean(win.focused && !win.minimized)
            return (
              <div
                key={win.appId}
                data-window-state={isFocused ? 'focused' : win.minimized ? 'minimized' : 'open'}
                className={`group relative flex shrink-0 items-center gap-1 rounded-[12px] border px-2 text-xs ${TACTILE_TRANSITION} hover:-translate-y-[1px] ${
                  embeddedMode ? 'h-8 max-w-[132px]' : 'h-10 max-w-[148px]'
                } ${
                  isFocused
                    ? 'border-white/[0.18] bg-white/[0.08] text-[#f1f5f9]'
                    : win.minimized
                      ? 'border-white/[0.06] bg-white/[0.02] text-[#94a3b8] hover:border-white/[0.14] hover:bg-white/[0.05] hover:text-[#f1f5f9]'
                      : 'border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)]/85 text-slate-200 hover:border-white/[0.18] hover:bg-white/[0.06] hover:text-white'
                }`}
                style={
                  isFocused
                    ? {
                        borderColor: `${accentHex}55`,
                        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.10), 0 4px 16px ${accentHex}16`,
                      }
                    : undefined
                }
              >
                <button
                  type="button"
                  data-window-pill={win.appId}
                  aria-pressed={isFocused}
                  onClick={() => onFocusWindow(win.appId)}
                  className={`flex min-w-0 items-center gap-1.5 truncate rounded-[6px] text-[11px] font-medium ${FOCUS_RING}`}
                  title={
                    win.minimized
                      ? `Restore ${win.title}`
                      : isFocused
                        ? `Minimize ${win.title}`
                        : `Focus ${win.title}`
                  }
                >
                  {win.kind === 'ai' ? (
                    <span className="shrink-0 text-[10px]" style={{ color: accentHex }}>
                      ✦
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        isFocused
                          ? ''
                          : win.minimized
                            ? 'bg-slate-500/70'
                            : 'bg-slate-400/75'
                      }`}
                      style={
                        isFocused
                          ? { backgroundColor: accentHex, boxShadow: `0 0 6px ${accentHex}` }
                          : undefined
                      }
                    />
                  )}
                  <span className="truncate">{win.title}</span>
                  {win.minimized && (
                    <span className="shrink-0 rounded-[6px] border border-white/[0.08] bg-white/[0.04] px-1 py-px font-mono text-[8.5px] uppercase tracking-wide text-[#94a3b8]">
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
                  title={`Close ${win.title} (Alt+W)`}
                  className={`rounded-[6px] p-0.5 text-[#7b8ba1] opacity-0 ${TACTILE_TRANSITION} hover:bg-white/[0.10] hover:text-[#f87171] group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 ${FOCUS_RING}`}
                >
                  <X className="h-3 w-3" />
                </button>
                {/* Crisp active-app indicator bar */}
                {isFocused && (
                  <span
                    aria-hidden="true"
                    data-active-app-indicator={win.appId}
                    className="pointer-events-none absolute bottom-[2px] left-1/2 h-[2px] w-5 -translate-x-1/2 rounded-full"
                    style={{
                      backgroundColor: accentHex,
                      boxShadow: `0 0 8px ${accentHex}aa`,
                    }}
                  />
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* 2-Axis Adaptive Context Switcher + F1-F10 Context Slots */}
      <div
        className={`hidden shrink-0 items-center gap-1 rounded-[12px] border border-white/[0.09] bg-white/[0.025] px-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:flex ${
          embeddedMode ? 'h-10' : 'h-11'
        }`}
      >
        <button
          type="button"
          data-adaptive-lane-prev="true"
          aria-label="Previous context lane ([)"
          onClick={() => onFlipHorizontal(-1)}
          title="Previous context lane ([)"
          className={`shrink-0 rounded-[8px] p-1 text-[#94a3b8] ${TACTILE_TRANSITION} hover:bg-white/[0.08] hover:text-[#f1f5f9] active:scale-[0.94] ${FOCUS_RING}`}
        >
          <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
        </button>

        <div className="flex min-w-[96px] max-w-[114px] flex-col items-center justify-center overflow-hidden px-1">
          <span
            className="max-w-[108px] truncate whitespace-nowrap font-mono text-[10px] font-bold tracking-wider"
            style={{ color: barAccent }}
          >
            {laneTitle}
          </span>
          <span
            data-adaptive-subdeck-label="true"
            className="max-w-[108px] truncate whitespace-nowrap font-mono text-[9px] tabular-nums text-[#94a3b8]"
          >
            {subDeckLabel} {subDeckIndex + 1}/{subDeckCount}
          </span>
          <div className="mt-0.5 flex items-center gap-1" role="tablist" aria-label="Context lanes">
            {visibleLanes.map((l) => {
              const active = l.id === lane
              return (
                <button
                  key={l.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Switch action bar to ${l.label} lane`}
                  data-adaptive-lane-dot={l.id}
                  onClick={() => onSelectLane(l.id)}
                  title={`Switch bar to ${l.label}`}
                  className={`h-1 shrink-0 rounded-full transition-[width,background-color,box-shadow] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${FOCUS_RING}`}
                  style={{
                    width: active ? 12 : 4,
                    backgroundColor: active ? barAccent : 'rgba(255,255,255,0.22)',
                    boxShadow: active ? `0 0 6px ${barAccent}88` : undefined,
                  }}
                />
              )
            })}
          </div>
        </div>

        <button
          type="button"
          data-adaptive-lane-next="true"
          aria-label="Next context lane (])"
          onClick={() => onFlipHorizontal(1)}
          title="Next context lane (])"
          className={`shrink-0 rounded-[8px] p-1 text-[#94a3b8] ${TACTILE_TRANSITION} hover:bg-white/[0.08] hover:text-[#f1f5f9] active:scale-[0.94] ${FOCUS_RING}`}
        >
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        </button>

        <span className="mx-0.5 h-7 w-px shrink-0 bg-white/[0.08]" aria-hidden="true" />

        <div className="flex shrink-0 flex-col items-center justify-between">
          <button
            type="button"
            aria-label="Previous vertical deck (PageUp)"
            onClick={() => onFlipVertical(-1)}
            title="Previous vertical deck (PageUp)"
            className={`shrink-0 rounded-[6px] p-0.5 text-[#94a3b8] ${TACTILE_TRANSITION} hover:bg-white/[0.08] hover:text-[#f1f5f9] active:scale-[0.92] ${FOCUS_RING}`}
          >
            <ChevronUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            aria-label="Next vertical deck (PageDown)"
            onClick={() => onFlipVertical(1)}
            title="Next vertical deck (PageDown)"
            className={`shrink-0 rounded-[6px] p-0.5 text-[#94a3b8] ${TACTILE_TRANSITION} hover:bg-white/[0.08] hover:text-[#f1f5f9] active:scale-[0.92] ${FOCUS_RING}`}
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Tactile F1–F10 Action Slots (subtle right-edge fade mask prevents hard-slice clipping; zero native scrollbar) */}
      <div
        role="group"
        aria-label="Quick action slots"
        data-adaptive-slots-track="true"
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          maskImage: 'linear-gradient(to right, #000 0%, #000 calc(100% - 22px), transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to right, #000 0%, #000 calc(100% - 22px), transparent 100%)',
        }}
        className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto overflow-y-hidden py-1 pr-6 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {slots.slice(0, embeddedMode ? 6 : 10).map((slot) => (
          <button
            key={`${slot.key}_${slot.id}`}
            type="button"
            onClick={slot.onRun}
            aria-label={`${slot.label} — ${slot.hint} (${slot.key})`}
            title={`${slot.label} — ${slot.hint} (${slot.key})`}
            style={
              slot.highlight
                ? {
                    borderColor: `${slot.accent}52`,
                    backgroundColor: `${slot.accent}14`,
                    boxShadow: `inset 0 1px 0 ${slot.accent}40, 0 0 14px ${slot.accent}14`,
                  }
                : undefined
            }
            data-adaptive-item={slot.id}
            className={`group relative flex ${
              embeddedMode ? 'h-[44px] min-w-[104px] px-2.5 py-1' : 'h-[46px] min-w-[110px] px-2.5 py-1.5'
            } shrink-0 flex-1 flex-col justify-center gap-[3px] rounded-[12px] border border-white/[0.08] bg-white/[0.025] text-left ${TACTILE_TRANSITION} hover:-translate-y-[1px] hover:border-white/[0.20] hover:bg-white/[0.075] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_rgba(0,0,0,0.38)] active:translate-y-0 active:scale-[0.98] ${FOCUS_RING}`}
          >
            <div className="flex w-full items-center justify-between gap-1 font-mono text-[9px] leading-none tabular-nums">
              <span className="rounded-[5px] bg-white/[0.05] px-1 py-[1px] leading-none text-[#94a3b8] transition-colors duration-[140ms] group-hover:bg-white/[0.10] group-hover:text-[#f1f5f9]">
                {slot.key}
              </span>
              <span
                className="leading-none transition-transform duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 motion-reduce:transform-none"
                style={{ color: slot.accent }}
              >
                {slot.icon}
              </span>
            </div>
            <span className="block w-full truncate text-[11px] font-medium leading-[1.25] text-[#f1f5f9]">
              {slot.label}
            </span>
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
              aria-label={`Bounded Context (${contextBadge.privacyLabel}), ${contextBadge.stepsCount} of 6 steps${contextBadge.frozen ? ', pinned' : ''}`}
              title={`Bounded Context (${contextBadge.privacyLabel}) · ${contextBadge.stepsCount}/6 steps${contextBadge.frozen ? ' · PINNED' : ''}`}
              className={`flex h-9 max-w-[136px] flex-col justify-center rounded-[12px] border px-2 text-left font-mono ${TACTILE_TRANSITION} hover:-translate-y-[1px] active:translate-y-0 ${FOCUS_RING} ${
                contextBadge.sensitive
                  ? 'border-[#f5a642]/45 bg-[#f5a642]/12 text-amber-200 hover:border-[#f5a642]/65'
                  : contextBadge.frozen
                    ? 'border-[#38bdf8]/50 bg-[#38bdf8]/14 text-sky-200 hover:border-[#38bdf8]/70'
                    : 'border-white/[0.09] bg-white/[0.025] text-slate-200 hover:border-white/[0.18] hover:bg-white/[0.06]'
              }`}
            >
              <span className="flex items-center gap-1 truncate whitespace-nowrap text-[9px] font-bold uppercase tracking-wider tabular-nums">
                {contextBadge.frozen ? (
                  <Pin className="h-2.5 w-2.5 shrink-0 text-[#38bdf8]" strokeWidth={1.8} />
                ) : contextBadge.sensitive ? (
                  <Shield className="h-2.5 w-2.5 shrink-0 text-[#f5a642]" strokeWidth={1.8} />
                ) : (
                  <CircleDot className="h-2.5 w-2.5 shrink-0 text-[#38bdf8]" strokeWidth={1.8} />
                )}
                <span>
                  {contextBadge.frozen ? 'PIN' : contextBadge.sensitive ? 'REDACT' : 'CTX'} · {contextBadge.stepsCount}/6
                </span>
              </span>
              <span className="truncate text-[9.5px] text-[#94a3b8]">{contextBadge.windowLabel}</span>
            </button>
          )}
          {quotaBadge && (
            <button
              type="button"
              data-uprize-quota-pill="true"
              onClick={quotaBadge.onOpenBackends}
              aria-label={quotaBadge.title}
              title={quotaBadge.title}
              className={`flex h-9 shrink-0 items-center whitespace-nowrap rounded-[12px] border border-white/[0.09] bg-white/[0.025] px-2.5 font-mono text-[10px] font-semibold tabular-nums text-sky-200 ${TACTILE_TRANSITION} hover:-translate-y-[1px] hover:border-[#38bdf8]/45 hover:bg-[#38bdf8]/12 active:translate-y-0 ${FOCUS_RING}`}
            >
              {quotaBadge.label}
            </button>
          )}
        </div>
      )}

      {/* Explicit Adaptive Bar Toggle & DarkGlass Popover */}
      {adaptiveControls && (
        <div className="relative ml-auto shrink-0">
          <button
            type="button"
            data-adaptive-toggle="true"
            aria-expanded={adaptiveControls.popoverOpen}
            aria-haspopup="dialog"
            onClick={adaptiveControls.onTogglePopover}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[12px] border px-2.5 font-mono text-[10px] font-semibold ${TACTILE_TRANSITION} hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.97] ${FOCUS_RING} ${
              embeddedMode ? 'h-9' : 'h-10'
            } ${
              adaptiveControls.popoverOpen
                ? 'border-[#38bdf8]/65 bg-[#38bdf8]/18 text-[#f1f5f9] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                : adaptiveControls.enabled
                  ? 'border-white/[0.11] bg-white/[0.035] text-sky-200 hover:border-[#38bdf8]/45 hover:bg-[#38bdf8]/12 hover:text-white'
                  : 'border-white/[0.08] bg-white/[0.02] text-[#94a3b8] hover:border-white/[0.16] hover:text-[#f1f5f9]'
            }`}
            title="Configure Adaptive Action Bar (learning, pins, ON/OFF)"
          >
            <Sparkles className="h-3 w-3 text-[#38bdf8]" strokeWidth={1.7} />
            <span>Adaptive</span>
          </button>

          {adaptiveControls.popoverOpen && (
            <AdaptivePopoverPanel adaptiveControls={adaptiveControls} />
          )}
        </div>
      )}
    </footer>
  )
}

export const MemoAdaptiveActionBar = memo(AdaptiveActionBar)
MemoAdaptiveActionBar.displayName = 'MemoAdaptiveActionBar'

export default MemoAdaptiveActionBar
