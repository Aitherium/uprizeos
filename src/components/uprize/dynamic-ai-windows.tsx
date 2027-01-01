'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   DYNAMIC AI WINDOWS — Real Floating OS Windows for A2UI v0.9 & MCP-to-UI

   Every non-shell voice or keyboard request spawns a genuine draggable,
   maximizable, minimizable floating OS window inside UprizeOS:
     • A2UI v0.9 mode: renders real catalog components via `<A2uiBlock />`
       with live two-way data bindings and bidirectional action round-trips
     • MCP-to-UI mode: hosts sandboxed `ui://` / `https://` MCP App panels
     • Bottom inline prompt bar inside each window lets the user reshape the
       generated app live with voice or text ("add a budget slider", "filter")
     • Exports live actions from the focused window straight into `F1–F10`!
   ═══════════════════════════════════════════════════════════════════════════ */

import { memo, useEffect, useRef, useState } from 'react'
import { scheduleVisibilityAwareInterval } from '@/lib/perf-budget'
import {
  ArrowRight,
  Bot,
  CornerDownLeft,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  RotateCcw,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react'
import { A2uiBlock } from '../a2ui/a2ui-block'
import type { ActionMessage, ErrorMessage } from '@/lib/a2ui/protocol'

export const UPRIZE_TOUCH_DRAG_V2_MARKER = 'uprize-touch-drag-v2'
export const UPRIZE_DYNAMIC_EVOLVE_V3_MARKER = 'uprize-dynamic-evolve-v3'

const QUICK_EVOLVE_CHIPS = [
  '+ Live chart',
  '+ Search & filter',
  '+ Compact layout',
  '+ Export JSON',
] as const

export interface DynamicAiAction {
  id: string
  label: string
  actionName: string
  hint: string
}

export interface DynamicAiSnapshot {
  title: string
  subtitle: string
  prompt: string
  engine: 'local-html' | 'local-llm' | 'a2ui-compiler' | 'mcp-ui'
  htmlSource?: string
  a2uiSource?: string
  actions: DynamicAiAction[]
}

export interface DynamicAiWindow {
  id: string
  ownerTier?: 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'
  surfaceId: string
  title: string
  subtitle: string
  prompt: string
  verb: string
  accent: string
  engine: 'local-html' | 'local-llm' | 'a2ui-compiler' | 'mcp-ui'
  htmlSource?: string
  a2uiSource?: string
  mcpUiUrl?: string
  actions: DynamicAiAction[]
  history?: DynamicAiSnapshot[]
  error?: string
  loading?: boolean
  minimized: boolean
  maximized: boolean
  x: number
  y: number
  w: number
  h: number
  z: number
  lastEvent?: string
  agentId?: string
  agentName?: string
  a2aTaskId?: string
  mcpBinding?: { pack: string; tool: string }
  trustTier?: 'T0' | 'T1' | 'T2'
  handoffTargets?: string[]
  receiptId?: string
}

export interface DynamicAiWindowHostProps {
  windows: readonly DynamicAiWindow[]
  focusedId: string | null
  swept: boolean
  onFocus: (id: string) => void
  onMove: (id: string, x: number, y: number) => void
  onResize: (id: string, w: number, h: number) => void
  onToggleMaximize: (id: string) => void
  onMinimize: (id: string) => void
  onClose: (id: string) => void
  onUndo: (id: string) => void
  onRetry: (win: DynamicAiWindow) => void
  onAction: (win: DynamicAiWindow, msg: ActionMessage | ErrorMessage) => void
  onFollowUp: (win: DynamicAiWindow, followUpPrompt: string) => void
  onHandoff?: (win: DynamicAiWindow, toAgent: string) => void
  onOpenInBrowser?: (url: string) => void
}

interface DynamicWindowCardProps {
  win: DynamicAiWindow
  focused: boolean
  onFocus: () => void
  onMove: (x: number, y: number) => void
  onResize: (w: number, h: number) => void
  onToggleMaximize: () => void
  onMinimize: () => void
  onClose: () => void
  onUndo: () => void
  onRetry: () => void
  onAction: (msg: ActionMessage | ErrorMessage) => void
  onFollowUp: (text: string) => void
  onHandoff?: (toAgent: string) => void
  onOpenInBrowser?: (url: string) => void
}

type DynamicWindowCardCallbacks = Omit<DynamicWindowCardProps, 'win' | 'focused'>

const MemoDynamicWindowCard = memo(
  function DynamicWindowCardInner({
    win,
    focused,
    callbacksRef,
  }: {
    win: DynamicAiWindow
    focused: boolean
    callbacksRef: React.MutableRefObject<DynamicWindowCardCallbacks>
  }) {
    const onFocus = () => callbacksRef.current.onFocus()
    const onMove = (x: number, y: number) => callbacksRef.current.onMove(x, y)
    const onResize = (w: number, h: number) => callbacksRef.current.onResize(w, h)
    const onToggleMaximize = () => callbacksRef.current.onToggleMaximize()
    const onMinimize = () => callbacksRef.current.onMinimize()
    const onClose = () => callbacksRef.current.onClose()
    const onUndo = () => callbacksRef.current.onUndo()
    const onRetry = () => callbacksRef.current.onRetry()
    const onAction = (msg: ActionMessage | ErrorMessage) => callbacksRef.current.onAction(msg)
    const onFollowUp = (text: string) => callbacksRef.current.onFollowUp(text)
    const onHandoff = callbacksRef.current.onHandoff
      ? (toAgent: string) => callbacksRef.current.onHandoff?.(toAgent)
      : undefined
    const onOpenInBrowser = callbacksRef.current.onOpenInBrowser
      ? (url: string) => callbacksRef.current.onOpenInBrowser?.(url)
      : undefined
    const [followUp, setFollowUp] = useState('')
    const [dragging, setDragging] = useState(false)
    const [resizing, setResizing] = useState(false)
    const [elapsedSec, setElapsedSec] = useState(0)
    const [handoffOpen, setHandoffOpen] = useState(false)
    const iframeRef = useRef<HTMLIFrameElement | null>(null)
    const sectionRef = useRef<HTMLElement | null>(null)
    const handoffRef = useRef<HTMLDivElement | null>(null)
    const dragRef = useRef<{
      pointerId: number
      startX: number
      startY: number
      origX: number
      origY: number
      lastX: number
      lastY: number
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

    useEffect(() => {
      if (!handoffOpen) return
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') setHandoffOpen(false)
      }
      const onDown = (ev: PointerEvent) => {
        if (handoffRef.current && !handoffRef.current.contains(ev.target as Node)) {
          setHandoffOpen(false)
        }
      }
      window.addEventListener('keydown', onKey)
      window.addEventListener('pointerdown', onDown)
      return () => {
        window.removeEventListener('keydown', onKey)
        window.removeEventListener('pointerdown', onDown)
      }
    }, [handoffOpen])

    useEffect(() => {
      if (!win.loading) {
        setElapsedSec(0)
        return
      }
      const t0 = Date.now()
      const handle = scheduleVisibilityAwareInterval(
        () => {
          setElapsedSec(Math.round(((Date.now() - t0) / 1000) * 10) / 10)
        },
        { intervalMs: 250, hiddenMode: 'pause', preventOverlap: true },
      )
      return () => handle.stop()
    }, [win.loading])

  const versionNum = (win.history?.length ?? 0) + 1

  useEffect(() => {
    const onInvoke = (ev: Event) => {
      const detail = (ev as CustomEvent<{ windowId?: string; action?: string }>).detail
      if (!detail || detail.windowId !== win.id || !detail.action) return
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'uprize-invoke', action: detail.action },
        '*',
      )
    }
    window.addEventListener('uprize-invoke-action', onInvoke)
    return () => window.removeEventListener('uprize-invoke-action', onInvoke)
  }, [win.id])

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

  const onHeaderDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (win.maximized || (e.target as HTMLElement).closest('button')) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (e.pointerType === 'touch' && !e.isPrimary) return
    e.preventDefault()
    onFocus()
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
      lastX: win.x,
      lastY: win.y,
    }
    setDragging(true)
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
  }

  const onHeaderMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d || d.pointerId !== e.pointerId) return
    e.preventDefault()
    const next = clampPos(d.origX + (e.clientX - d.startX), d.origY + (e.clientY - d.startY))
    d.lastX = next.x
    d.lastY = next.y
    if (sectionRef.current) {
      sectionRef.current.style.transform = `translate3d(${next.x - d.origX}px, ${next.y - d.origY}px, 0)`
    }
  }

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d || d.pointerId !== e.pointerId) return
    dragRef.current = null
    setDragging(false)
    if (sectionRef.current) {
      sectionRef.current.style.left = `${d.lastX}px`
      sectionRef.current.style.top = `${d.lastY}px`
      sectionRef.current.style.transform = ''
    }
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      /* ignore */
    }
    if (d.lastX !== d.origX || d.lastY !== d.origY) {
      onMove(d.lastX, d.lastY)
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
      data-touch-drag={UPRIZE_TOUCH_DRAG_V2_MARKER}
      aria-label={win.title}
      onPointerDown={onFocus}
      style={{
        ...boxStyle,
        contain: 'layout paint',
        willChange: dragging ? 'transform' : undefined,
        borderColor: focused ? `${win.accent}52` : 'rgba(255,255,255,0.09)',
        boxShadow: focused
          ? `inset 0 1px 0 rgba(255,255,255,0.09), 0 28px 72px rgba(0,0,0,0.74), 0 0 0 1px ${win.accent}24`
          : 'inset 0 1px 0 rgba(255,255,255,0.05), 0 16px 40px rgba(0,0,0,0.56)',
      }}
      className={`pointer-events-auto absolute flex flex-col overflow-hidden rounded-2xl border bg-[#0c0e13]/94 backdrop-blur-md ${
        dragging ? '' : 'transition-[box-shadow,border-color] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
      }`}
    >
      {/* Window Titlebar (Draggable — touch-action: none + GPU translate3d) */}
      <div
        data-uprize-drag-handle=""
        onPointerDown={onHeaderDown}
        onPointerMove={onHeaderMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={finishDrag}
        onDoubleClick={onToggleMaximize}
        style={{ touchAction: win.maximized ? 'manipulation' : 'none' }}
        className={`flex h-10 shrink-0 select-none items-center justify-between border-b border-white/[0.08] bg-[#090b10]/96 px-3 ${
          win.maximized ? 'cursor-default' : 'cursor-grab touch-none active:cursor-grabbing'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden pr-2">
          <Sparkles className="h-3.5 w-3.5 shrink-0" style={{ color: win.accent }} />
          <span className="truncate text-[12.5px] font-semibold tracking-[-0.01em] text-[#f1f5f9]">{win.title}</span>
          {win.agentId && (
            <span
              data-dynamic-agent-pill={win.agentId}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-200"
              title={win.agentName || `@${win.agentId}`}
            >
              <Bot className="h-2.5 w-2.5" />
              <span>@{win.agentId}</span>
            </span>
          )}
          {win.trustTier && (
            <span
              data-dynamic-trust-tier={win.trustTier}
              className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                win.trustTier === 'T2'
                  ? 'border-rose-400/45 bg-rose-500/15 text-rose-200'
                  : win.trustTier === 'T1'
                    ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                    : 'border-sky-400/40 bg-sky-500/12 text-sky-200'
              }`}
            >
              {win.trustTier}
            </span>
          )}
          {win.mcpBinding && (
            <span
              data-dynamic-mcp-badge={`${win.mcpBinding.pack}.${win.mcpBinding.tool}`}
              className="hidden shrink-0 items-center gap-1 rounded-full border border-white/[0.10] bg-white/[0.04] px-2 py-0.5 font-mono text-[9.5px] text-sky-200 md:inline-flex"
            >
              <Wrench className="h-2.5 w-2.5" />
              <span>
                {win.mcpBinding.pack}.{win.mcpBinding.tool}
              </span>
            </span>
          )}
          <span
            className="hidden shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase tabular-nums sm:inline"
            style={{
              borderColor: `${win.accent}38`,
              backgroundColor: `${win.accent}12`,
              color: win.accent,
            }}
          >
            {win.engine === 'mcp-ui'
              ? 'MCP-UI'
              : win.engine === 'local-html'
                ? `LIVE AI v${versionNum}`
                : win.engine === 'local-llm'
                  ? `AI LIVE v${versionNum}`
                  : `A2UI v${versionNum}`}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {(win.agentId || (win.handoffTargets && win.handoffTargets.length > 0)) && (
            <div ref={handoffRef} className="relative">
              <button
                type="button"
                data-dynamic-handoff-trigger={win.id}
                aria-expanded={handoffOpen}
                aria-haspopup="menu"
                onClick={(e) => {
                  e.stopPropagation()
                  setHandoffOpen((v) => !v)
                }}
                title="Hand off this dynamic workspace to another A2A agent"
                className="flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/14 px-2 py-1 font-mono text-[10px] font-semibold text-sky-100 transition-[background-color,border-color,transform] duration-[140ms] hover:border-sky-400/55 hover:bg-sky-500/24 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
              >
                <span>Hand Off</span>
                <ArrowRight className="h-2.5 w-2.5" />
              </button>
              {handoffOpen && (
                <div
                  role="menu"
                  data-dynamic-handoff-menu={win.id}
                  className="absolute right-0 top-[30px] z-30 w-52 rounded-xl border border-white/[0.11] bg-[#0c0e13]/98 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_52px_rgba(0,0,0,0.75)] backdrop-blur-md"
                >
                  <div className="px-2 py-1 font-mono text-[9.5px] uppercase tracking-wider text-[#94a3b8]">
                    A2A Handoff Target
                  </div>
                  {(win.handoffTargets && win.handoffTargets.length > 0
                    ? win.handoffTargets
                    : ['hydra-ops-agent', 'hydra', 'whisperwell-agent', 'atlas']
                  ).map((target) => (
                    <button
                      key={target}
                      type="button"
                      role="menuitem"
                      data-dynamic-handoff-target={target}
                      onClick={(e) => {
                        e.stopPropagation()
                        setHandoffOpen(false)
                        if (onHandoff) {
                          onHandoff(target)
                        } else {
                          onAction({
                            action: {
                              name: 'a2a_handoff',
                              surfaceId: win.surfaceId,
                              sourceComponentId: 'window_handoff_menu',
                              timestamp: new Date().toISOString(),
                              context: {
                                from_agent: win.agentId || 'hydra',
                                to_agent: target,
                                prompt: win.prompt,
                              },
                            },
                          })
                        }
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-mono text-[10.5px] text-sky-100 transition-colors duration-[140ms] hover:bg-sky-500/18 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                    >
                      <span>@{target}</span>
                      <ArrowRight className="h-2.5 w-2.5 text-sky-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {win.loading && (
            <span className="mr-1 inline-flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] tabular-nums text-sky-200">
              <Loader2 className="h-3 w-3 animate-spin text-sky-400" />
              <span>{elapsedSec.toFixed(1)}s</span>
            </span>
          )}
          {(win.history?.length ?? 0) > 0 && !win.mcpUiUrl && (
            <button
              type="button"
              onClick={onUndo}
              aria-label={`Undo to version ${versionNum - 1}`}
              title={`Undo to v${versionNum - 1}`}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94a3b8] transition-[background-color,color] duration-[140ms] hover:bg-white/[0.07] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          {win.mcpUiUrl && (
            <button
              type="button"
              onClick={() => { if (win.mcpUiUrl) { if (onOpenInBrowser) onOpenInBrowser(win.mcpUiUrl); else onFollowUp(`Summarize and interact with ${win.mcpUiUrl}`) } }}
              aria-label="Open in OS Browser"
              title="Open in OS Browser"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94a3b8] transition-[background-color,color] duration-[140ms] hover:bg-white/[0.07] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onMinimize}
            aria-label="Minimize window"
            title="Minimize"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94a3b8] transition-[background-color,color] duration-[140ms] hover:bg-white/[0.07] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label={win.maximized ? 'Restore window' : 'Maximize window'}
            title={win.maximized ? 'Restore' : 'Maximize'}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94a3b8] transition-[background-color,color] duration-[140ms] hover:bg-white/[0.07] hover:text-[#f1f5f9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            {win.maximized ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close window"
            title="Close (Alt+W)"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#94a3b8] transition-[background-color,color] duration-[140ms] hover:bg-rose-500/20 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Body: Live AI HTML5 App OR A2UI v0.9 Renderer OR MCP-to-UI Sandboxed Frame */}
      <div
        className={`relative min-w-0 ${
          win.htmlSource ? 'min-h-0 flex-1 overflow-hidden p-0' : 'min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3.5'
        } ${dragging || resizing ? 'pointer-events-none select-none' : ''}`}
      >
        {win.mcpUiUrl ? (
          <iframe
            src={win.mcpUiUrl}
            title={win.title}
            sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
            className="h-full min-h-[320px] w-full rounded-xl border border-white/[0.08] bg-[#07080b]"
          />
        ) : win.htmlSource ? (
          <iframe
            ref={iframeRef}
            srcDoc={win.htmlSource}
            title={win.title}
            sandbox="allow-scripts allow-forms"
            className="h-full min-h-[380px] w-full border-0 bg-[#07080b]"
          />
        ) : win.a2uiSource ? (
          <A2uiBlock
            source={win.a2uiSource}
            onEvent={(_text, msg) => onAction(msg)}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2.5 px-4 text-center font-mono text-xs text-[#cbd5e1]">
            <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
            <span className="tabular-nums">
              Synthesizing live interactive interface… {elapsedSec > 0 ? `${elapsedSec.toFixed(1)}s` : ''}
            </span>
            <span className="max-w-[380px] truncate text-[11px] text-[#7b8ba1]">{win.prompt}</span>
          </div>
        )}
        {win.loading && (win.htmlSource || win.a2uiSource) && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#07080b]/72 backdrop-blur-sm">
            <div className="flex items-center gap-2.5 rounded-xl border border-sky-400/35 bg-[#0c0e13]/96 px-4 py-2.5 font-mono text-xs tabular-nums text-sky-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_48px_rgba(0,0,0,0.7)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
              <span>Refining interface… {elapsedSec.toFixed(1)}s</span>
            </div>
          </div>
        )}
      </div>

      {win.receiptId && (
        <div className="flex items-center justify-between gap-2 border-t border-white/[0.07] bg-sky-500/[0.05] px-3.5 py-1.5 font-mono text-[10px] tabular-nums text-sky-200/90">
          <span className="truncate">
            receipt: {win.receiptId}
            {win.a2aTaskId ? ` · task: ${win.a2aTaskId}` : ''}
          </span>
          {win.lastEvent && <span className="truncate pl-2 text-[#94a3b8]">{win.lastEvent}</span>}
        </div>
      )}

      {win.error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 border-t border-rose-400/25 bg-rose-500/[0.09] px-3.5 py-1.5 font-mono text-[10.5px] text-rose-100"
        >
          <span className="truncate">{win.error}</span>
          <div className="flex shrink-0 items-center gap-1.5">
            {(win.history?.length ?? 0) > 0 && (
              <button
                type="button"
                onClick={onUndo}
                className="rounded-lg border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[#f1f5f9] transition-colors duration-[140ms] hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
              >
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg border border-rose-400/35 bg-rose-500/20 px-2.5 py-0.5 text-rose-50 transition-colors duration-[140ms] hover:bg-rose-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Inline AI Iteration Footer (Reshape this generated app via keyboard/voice or 1-click chips) */}
      {!win.mcpUiUrl && (
        <div
          data-evolve-marker={UPRIZE_DYNAMIC_EVOLVE_V3_MARKER}
          className="shrink-0 border-t border-white/[0.08] bg-[#090b10]/94 px-3 py-2"
        >
          <div className="mb-1.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {QUICK_EVOLVE_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={win.loading}
                onClick={() => onFollowUp(chip)}
                className="shrink-0 rounded-[6px] border border-white/[0.09] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-[#cbd5e1] transition-[border-color,background-color,color,transform] duration-[140ms] hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-40"
              >
                {chip}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const q = followUp.trim()
              if (!q || win.loading) return
              onFollowUp(q)
              setFollowUp('')
            }}
            className="flex items-center gap-1.5"
          >
            <input
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  if (followUp) setFollowUp('')
                  else (e.currentTarget as HTMLInputElement).blur()
                }
              }}
              placeholder="Refine this interface (e.g. 'add a chart' or 'make it kanban')…"
              aria-label="Refine dynamic interface"
              className="min-w-0 flex-1 rounded-lg border border-white/[0.09] bg-[#07080b]/90 px-2.5 py-1.5 text-xs text-[#f1f5f9] placeholder:text-[#7b8ba1] transition-[border-color,box-shadow] duration-[140ms] focus:border-sky-400/55 focus:outline-none focus:ring-2 focus:ring-sky-400/15"
            />
            <button
              type="submit"
              disabled={win.loading || !followUp.trim()}
              className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 transition-[opacity,transform] duration-[140ms] hover:opacity-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-45"
              style={{ backgroundColor: win.accent }}
            >
              <span>Evolve</span>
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
  },
  (prev, next) => prev.win === next.win && prev.focused === next.focused,
)

function DynamicWindowCard(props: DynamicWindowCardProps) {
  const { win, focused, ...callbacks } = props
  const callbacksRef = useRef<DynamicWindowCardCallbacks>(callbacks)
  callbacksRef.current = callbacks
  return <MemoDynamicWindowCard win={win} focused={focused} callbacksRef={callbacksRef} />
}

export function DynamicAiWindowHost({
  windows,
  focusedId,
  swept,
  onFocus,
  onMove,
  onResize,
  onToggleMaximize,
  onMinimize,
  onClose,
  onUndo,
  onRetry,
  onAction,
  onFollowUp,
  onHandoff,
  onOpenInBrowser,
}: DynamicAiWindowHostProps) {
  const visible = windows.filter((w) => !w.minimized)
  if (visible.length === 0) return null

  return (
    <div
      aria-hidden={swept}
      className={`pointer-events-none absolute inset-0 z-[24] transition-[transform,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        swept ? 'opacity-0 scale-[0.96] -translate-x-6 [&_*]:!pointer-events-none' : 'opacity-100 scale-100 translate-x-0'
      }`}
    >
      {visible.map((win) => (
        <DynamicWindowCard
          key={win.id}
          win={win}
          focused={win.id === focusedId}
          onFocus={() => onFocus(win.id)}
          onMove={(x, y) => onMove(win.id, x, y)}
          onResize={(w, h) => onResize(win.id, w, h)}
          onToggleMaximize={() => onToggleMaximize(win.id)}
          onMinimize={() => onMinimize(win.id)}
          onClose={() => onClose(win.id)}
          onUndo={() => onUndo(win.id)}
          onOpenInBrowser={onOpenInBrowser}
          onRetry={() => onRetry(win)}
          onAction={(msg) => onAction(win, msg)}
          onFollowUp={(text) => onFollowUp(win, text)}
          onHandoff={onHandoff ? (toAgent) => onHandoff(win, toAgent) : undefined}
        />
      ))}
    </div>
  )
}

export const MemoDynamicAiWindowHost = memo(DynamicAiWindowHost)

export default MemoDynamicAiWindowHost
