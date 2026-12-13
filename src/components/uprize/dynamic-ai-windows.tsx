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

import { useRef, useState } from 'react'
import {
  CornerDownLeft,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Sparkles,
  X,
} from 'lucide-react'
import { A2uiBlock } from '../a2ui/a2ui-block'
import type { ActionMessage, ErrorMessage } from '@/lib/a2ui/protocol'

export interface DynamicAiAction {
  id: string
  label: string
  actionName: string
  hint: string
}

export interface DynamicAiWindow {
  id: string
  surfaceId: string
  title: string
  subtitle: string
  prompt: string
  verb: string
  accent: string
  engine: 'local-llm' | 'a2ui-compiler' | 'mcp-ui'
  a2uiSource?: string
  mcpUiUrl?: string
  actions: DynamicAiAction[]
  loading?: boolean
  minimized: boolean
  maximized: boolean
  x: number
  y: number
  w: number
  h: number
  z: number
  lastEvent?: string
}

export interface DynamicAiWindowHostProps {
  windows: readonly DynamicAiWindow[]
  focusedId: string | null
  swept: boolean
  onFocus: (id: string) => void
  onMove: (id: string, x: number, y: number) => void
  onToggleMaximize: (id: string) => void
  onMinimize: (id: string) => void
  onClose: (id: string) => void
  onAction: (win: DynamicAiWindow, msg: ActionMessage | ErrorMessage) => void
  onFollowUp: (win: DynamicAiWindow, followUpPrompt: string) => void
}

function DynamicWindowCard({
  win,
  focused,
  onFocus,
  onMove,
  onToggleMaximize,
  onMinimize,
  onClose,
  onAction,
  onFollowUp,
}: {
  win: DynamicAiWindow
  focused: boolean
  onFocus: () => void
  onMove: (x: number, y: number) => void
  onToggleMaximize: () => void
  onMinimize: () => void
  onClose: () => void
  onAction: (msg: ActionMessage | ErrorMessage) => void
  onFollowUp: (text: string) => void
}) {
  const [followUp, setFollowUp] = useState('')
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null)

  const onHeaderDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (win.maximized || (e.target as HTMLElement).closest('button')) return
    onFocus()
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onHeaderMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    onMove(Math.max(12, dragRef.current.origX + dx), Math.max(8, dragRef.current.origY + dy))
  }

  const onHeaderUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return
    dragRef.current = null
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
  }

  const boxStyle: React.CSSProperties = win.maximized
    ? { left: 10, top: 8, right: 10, bottom: 10, zIndex: win.z }
    : {
        left: win.x,
        top: win.y,
        width: `min(${win.w}px, calc(100vw - 24px))`,
        height: `min(${win.h}px, calc(100vh - 130px))`,
        zIndex: win.z,
      }

  return (
    <section
      onMouseDown={onFocus}
      style={{
        ...boxStyle,
        borderColor: focused ? `${win.accent}66` : 'rgba(255,255,255,0.11)',
        boxShadow: focused
          ? `0 24px 64px rgba(0,0,0,0.72), 0 0 0 1px ${win.accent}28`
          : '0 14px 36px rgba(0,0,0,0.55)',
      }}
      className="pointer-events-auto absolute flex flex-col overflow-hidden rounded-2xl border bg-[#070B12]/94 backdrop-blur-2xl transition-shadow"
    >
      {/* Window Titlebar (Draggable) */}
      <div
        onPointerDown={onHeaderDown}
        onPointerMove={onHeaderMove}
        onPointerUp={onHeaderUp}
        onDoubleClick={onToggleMaximize}
        className="flex h-10 shrink-0 cursor-grab items-center justify-between border-b border-white/[0.08] bg-[#0A0F1A]/95 px-3 active:cursor-grabbing"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 shrink-0" style={{ color: win.accent }} />
          <span className="truncate text-xs font-semibold text-white">{win.title}</span>
          <span
            className="hidden rounded-full border px-1.5 py-0.5 font-mono text-[9px] uppercase sm:inline"
            style={{
              borderColor: `${win.accent}44`,
              backgroundColor: `${win.accent}14`,
              color: win.accent,
            }}
          >
            {win.engine === 'mcp-ui' ? 'MCP-UI' : win.engine === 'local-llm' ? 'AI LIVE' : 'A2UI v0.9'}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {win.loading && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin text-emerald-400" />}
          {win.mcpUiUrl && (
            <button
              type="button"
              onClick={() => window.open(win.mcpUiUrl, '_blank', 'noopener,noreferrer')}
              title="Open in new tab"
              className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onMinimize}
            title="Minimize"
            className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            title={win.maximized ? 'Restore' : 'Maximize'}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white"
          >
            {win.maximized ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close (Alt+W)"
            className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Body: Live A2UI v0.9 Renderer OR MCP-to-UI Sandboxed Frame */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {win.mcpUiUrl ? (
          <iframe
            src={win.mcpUiUrl}
            title={win.title}
            sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
            className="h-full min-h-[320px] w-full rounded-xl border border-white/[0.08] bg-black"
          />
        ) : win.a2uiSource ? (
          <A2uiBlock
            source={win.a2uiSource}
            onEvent={(_text, msg) => onAction(msg)}
          />
        ) : (
          <div className="flex h-full items-center justify-center gap-2 font-mono text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
            <span>Synthesizing interactive UI...</span>
          </div>
        )}
      </div>

      {/* Inline AI Iteration Footer (Reshape this generated app via keyboard/voice) */}
      {!win.mcpUiUrl && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const q = followUp.trim()
            if (!q) return
            onFollowUp(q)
            setFollowUp('')
          }}
          className="flex shrink-0 items-center gap-1.5 border-t border-white/[0.07] bg-black/45 px-2.5 py-2"
        >
          <input
            value={followUp}
            onChange={(e) => setFollowUp(e.target.value)}
            placeholder="Evolve this app (e.g. 'add a stress test' or 'simplify')..."
            className="flex-1 rounded-lg border border-white/[0.08] bg-black/50 px-2.5 py-1 text-xs text-white placeholder:text-slate-500 focus:border-white/25 focus:outline-none"
          />
          <button
            type="submit"
            disabled={win.loading}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
            style={{ backgroundColor: win.accent }}
          >
            <span>Evolve</span>
            <CornerDownLeft className="h-3 w-3" />
          </button>
        </form>
      )}
    </section>
  )
}

export function DynamicAiWindowHost({
  windows,
  focusedId,
  swept,
  onFocus,
  onMove,
  onToggleMaximize,
  onMinimize,
  onClose,
  onAction,
  onFollowUp,
}: DynamicAiWindowHostProps) {
  const visible = windows.filter((w) => !w.minimized)
  if (visible.length === 0) return null

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-[24] transition-all duration-300 ${
        swept ? 'opacity-0 scale-[0.94] -translate-x-8' : 'opacity-100'
      }`}
    >
      {visible.map((win) => (
        <DynamicWindowCard
          key={win.id}
          win={win}
          focused={win.id === focusedId}
          onFocus={() => onFocus(win.id)}
          onMove={(x, y) => onMove(win.id, x, y)}
          onToggleMaximize={() => onToggleMaximize(win.id)}
          onMinimize={() => onMinimize(win.id)}
          onClose={() => onClose(win.id)}
          onAction={(msg) => onAction(win, msg)}
          onFollowUp={(text) => onFollowUp(win, text)}
        />
      ))}
    </div>
  )
}

export default DynamicAiWindowHost
