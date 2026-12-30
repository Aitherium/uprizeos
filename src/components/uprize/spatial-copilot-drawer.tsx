'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS NATIVE COPILOT DRAWER — 100% Pure, Zero-Aitherium Side Assistant

   No external vendor iframe: runs natively inside UprizeOS with three tabs:
     • Assistant: voice/text prompt loop rendering live inline A2UI v0.9 UI
       with 1-click "Pop to Window" onto the spatial desktop
     • Apps & MCP: inspect running Dynamic AI Windows + mount MCP-to-UI URLs
     • Activity: live AG-UI event stream (`RUN_STARTED`, `A2UI_SURFACE`, ...)
   ═══════════════════════════════════════════════════════════════════════════ */

import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  AppWindow,
  CornerDownLeft,
  ExternalLink,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Pin,
  PinOff,
  Sparkles,
} from 'lucide-react'
import { A2uiBlock } from '../a2ui/a2ui-block'
import { agUiBus, type AgUiEvent } from './ag-ui-bus'
import type { DynamicAiWindow } from './dynamic-ai-windows'
import { requestUprizeGenerateUi } from './static-client-fallback'

const COPILOT_PIN_KEY = 'uprizeos:copilot-pinned:v2'

interface CopilotGeneratedPayload {
  prompt: string
  verb?: string
  title?: string
  subtitle?: string
  accent?: string
  engine?: 'local-html' | 'local-llm' | 'a2ui-compiler'
  htmlSource?: string
  a2uiSource?: string
  actions?: Array<{ id: string; label: string; actionName: string; hint: string }>
}

interface CopilotMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  htmlSource?: string
  a2uiSource?: string
  title?: string
  subtitle?: string
  accent?: string
  engine?: 'local-html' | 'local-llm' | 'a2ui-compiler'
  actions?: Array<{ id: string; label: string; actionName: string; hint: string }>
  prompt?: string
  verb?: string
}

export interface SpatialCopilotDrawerProps {
  open: boolean
  accentHex: string
  voiceListening?: boolean
  hideEdgeHandle?: boolean
  dynamicWindows?: readonly DynamicAiWindow[]
  onOpenChange: (open: boolean) => void
  onPulse?: () => void
  onToggleVoice?: () => void
  onPopToWindow?: (prompt: string, verb?: string, prebuilt?: CopilotGeneratedPayload) => void
  onMountMcpUi?: (url: string, title: string) => void
  onFocusDynamicWindow?: (id: string) => void
}

export function SpatialCopilotDrawer({
  open,
  accentHex,
  voiceListening = false,
  hideEdgeHandle = false,
  dynamicWindows = [],
  onOpenChange,
  onPulse,
  onToggleVoice,
  onPopToWindow,
  onMountMcpUi,
  onFocusDynamicWindow,
}: SpatialCopilotDrawerProps) {
  const [mounted, setMounted] = useState(false)
  const [selfEmbedded, setSelfEmbedded] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [wide, setWide] = useState(false)
  const [tab, setTab] = useState<'chat' | 'apps' | 'activity'>('chat')
  const [input, setInput] = useState('')
  const [mcpUrl, setMcpUrl] = useState('')
  const [mcpError, setMcpError] = useState('')
  const [busy, setBusy] = useState(false)
  const didInitPinRef = useRef(false)
  const [events, setEvents] = useState<readonly AgUiEvent[]>(() => agUiBus.recent(16))
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Describe any tool, dashboard, checklist, or workflow — I will generate an interactive A2UI app live here or pop it onto your desktop.',
    },
  ])

  useEffect(() => {
    setMounted(true)
    let embeddedEnv = false
    try {
      const sp = new URLSearchParams(window.location.search)
      embeddedEnv = sp.get('embed') === '1' || sp.get('embed') === 'true' || window.self !== window.top
    } catch {
      embeddedEnv = true
    }
    setSelfEmbedded(embeddedEnv)
    if (didInitPinRef.current) return
    didInitPinRef.current = true
    if (hideEdgeHandle || embeddedEnv) return
    try {
      const saved = window.localStorage.getItem(COPILOT_PIN_KEY)
      if (saved === '1') {
        setPinned(true)
        onOpenChange(true)
      }
    } catch {
      /* ignore */
    }
  }, [hideEdgeHandle, onOpenChange])

  useEffect(() => {
    return agUiBus.subscribe(() => {
      setEvents(agUiBus.recent(16))
    })
  }, [])

  const togglePin = () => {
    setPinned((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(COPILOT_PIN_KEY, next ? '1' : '0')
      } catch {
        /* ignore */
      }
      if (next) onOpenChange(true)
      return next
    })
  }

  const sendPrompt = async (raw: string) => {
    const q = raw.trim()
    if (!q || busy) return
    setInput('')
    setBusy(true)
    onPulse?.()
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: q }])
    try {
      const data = await requestUprizeGenerateUi({ prompt: q })
      if (!data.ok || (!data.htmlSource && !data.a2uiSource)) {
        throw new Error('Could not generate UI')
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: `Generated "${data.title || 'Interactive App'}"`,
          title: data.title,
          subtitle: data.subtitle,
          accent: data.accent,
          engine: data.engine,
          verb: data.verb,
          prompt: q,
          htmlSource: data.htmlSource || undefined,
          a2uiSource: data.a2uiSource,
          actions: Array.isArray(data.actions) ? data.actions : [],
        },
      ])
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'try again'
      setMessages((prev) => [
        ...prev,
        { id: `e_${Date.now()}`, role: 'assistant', text: `Failed to synthesize UI (${detail}) — click Pop or retry.` },
      ])
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {mounted && !open && !hideEdgeHandle && !selfEmbedded && (
        <button
          type="button"
          onClick={() => {
            onOpenChange(true)
            onPulse?.()
          }}
          title="Open Copilot (Alt+C)"
          className="pointer-events-auto absolute right-0 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-2 rounded-l-2xl border border-r-0 border-white/[0.12] bg-[#06090F]/76 px-2 py-3.5 text-sky-300 backdrop-blur-xl shadow-2xl transition hover:border-sky-400/50 hover:bg-[#0B121F]/90 hover:text-white"
        >
          <Sparkles className="h-3.5 w-3.5" style={{ color: accentHex }} />
          <span
            className="font-mono text-[10px] font-semibold uppercase tracking-widest"
            style={{ writingMode: 'vertical-rl' }}
          >
            copilot
          </span>
          <PanelRightOpen className="h-3 w-3 opacity-70" />
        </button>
      )}

      <aside
        className={`pointer-events-auto fixed bottom-[70px] right-2.5 top-[42px] z-[42] flex flex-col overflow-hidden rounded-2xl border border-white/[0.13] bg-[#06090F]/94 backdrop-blur-2xl shadow-2xl transition-all duration-200 ${
          open
            ? wide
              ? 'w-[min(560px,92vw)] opacity-100 translate-x-0'
              : 'w-[min(410px,92vw)] opacity-100 translate-x-0'
            : 'pointer-events-none w-0 translate-x-8 opacity-0'
        }`}
        style={open ? { boxShadow: `0 24px 64px rgba(0,0,0,0.7), 0 0 0 1px ${accentHex}28` } : undefined}
      >
        {/* Header */}
        <div className="flex h-10 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#080C14]/95 px-3">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-white">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accentHex }} />
            <span>Copilot</span>
            <span className="text-[10px] font-normal text-slate-400">a2ui · mcp · ag-ui</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setWide((w) => !w)}
              title={wide ? 'Compact' : 'Wide'}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white"
            >
              {wide ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={togglePin}
              title={pinned ? 'Unpin' : 'Pin open'}
              className={`rounded-lg p-1 ${
                pinned ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              {pinned ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setPinned(false)
                try { window.localStorage.setItem(COPILOT_PIN_KEY, '0') } catch { /* ignore */ }
                onOpenChange(false)
              }}
              title="Close (Alt+C)"
              className="rounded-lg p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white"
            >
              <PanelRightClose className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Clean Tab Bar */}
        <div className="flex shrink-0 items-center gap-1 border-b border-white/[0.07] bg-black/30 px-2.5 py-1.5 font-mono text-[10px]">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 ${
              tab === 'chat' ? 'bg-white/[0.11] text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="h-3 w-3" style={{ color: tab === 'chat' ? accentHex : undefined }} />
            <span>Assistant</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('apps')}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 ${
              tab === 'apps' ? 'bg-white/[0.11] text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <AppWindow className="h-3 w-3" />
            <span>Apps ({dynamicWindows.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('activity')}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 ${
              tab === 'activity' ? 'bg-white/[0.11] text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="h-3 w-3" />
            <span>AG-UI</span>
          </button>
        </div>

        {/* Body */}
        {tab === 'chat' && (
          <>
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl border p-2.5 ${
                    m.role === 'user'
                      ? 'ml-8 border-sky-400/25 bg-sky-500/10 text-sky-50'
                      : 'border-white/[0.08] bg-white/[0.03] text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="leading-relaxed">{m.text}</span>
                    {(m.htmlSource || m.a2uiSource) && m.prompt && onPopToWindow && (
                      <button
                        type="button"
                        onClick={() =>
                          onPopToWindow(m.prompt!, m.verb, {
                            prompt: m.prompt!,
                            verb: m.verb,
                            title: m.title,
                            subtitle: m.subtitle,
                            accent: m.accent,
                            engine: m.engine,
                            htmlSource: m.htmlSource,
                            a2uiSource: m.a2uiSource,
                            actions: m.actions,
                          })
                        }
                        className="flex shrink-0 items-center gap-1 rounded-md border border-white/[0.12] bg-black/40 px-2 py-0.5 font-mono text-[10px] text-sky-300 hover:bg-sky-500/15"
                      >
                        <ExternalLink className="h-2.5 w-2.5" />
                        <span>Pop Window</span>
                      </button>
                    )}
                  </div>
                  {m.htmlSource ? (
                    <div className="mt-2 overflow-hidden rounded-xl border border-white/[0.08] bg-[#070B12]">
                      <iframe
                        srcDoc={m.htmlSource}
                        title={m.title || 'Generated App Preview'}
                        sandbox="allow-scripts allow-forms"
                        className="h-[240px] w-full border-0 bg-[#070B12]"
                      />
                    </div>
                  ) : m.a2uiSource ? (
                    <div className="mt-2">
                      <A2uiBlock
                        source={m.a2uiSource}
                        onEvent={(_t, ev) => {
                          if ('action' in ev && m.prompt) {
                            onPopToWindow?.(`${m.prompt} (${ev.action.name})`, m.verb)
                          }
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                void sendPrompt(input)
              }}
              className="flex shrink-0 items-center gap-1.5 border-t border-white/[0.08] bg-black/50 p-2.5"
            >
              {onToggleVoice && (
                <button
                  type="button"
                  onClick={onToggleVoice}
                  title="Voice input (Alt+V)"
                  className={`rounded-lg border p-1.5 ${
                    voiceListening
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200 animate-pulse'
                      : 'border-white/[0.10] text-slate-400 hover:text-white'
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                </button>
              )}
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask or generate an app..."
                className="flex-1 rounded-lg border border-white/[0.09] bg-black/50 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-white/25 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-950 disabled:opacity-50"
                style={{ backgroundColor: accentHex }}
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CornerDownLeft className="h-3.5 w-3.5" />}
              </button>
            </form>
          </>
        )}

        {tab === 'apps' && (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 text-xs">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const u = mcpUrl.trim()
                if (!/^https?:\/\//i.test(u)) {
                  setMcpError('Enter a valid http:// or https:// MCP App URL.')
                  return
                }
                setMcpError('')
                let title = 'MCP App'
                try { title = `MCP · ${new URL(u).hostname.replace(/^www\./, '')}` } catch { /* ignore */ }
                onMountMcpUi?.(u, title)
                setMcpUrl('')
              }}
              className="space-y-1.5 rounded-xl border border-white/[0.09] bg-black/40 p-2.5"
            >
              <div className="font-mono text-[10px] uppercase text-slate-400">Mount MCP-to-UI Surface</div>
              <div className="flex gap-1.5">
                <input
                  value={mcpUrl}
                  onChange={(e) => {
                    setMcpUrl(e.target.value)
                    if (mcpError) setMcpError('')
                  }}
                  placeholder="https://... (MCP App URL)"
                  className="flex-1 rounded-lg border border-white/[0.09] bg-black/50 px-2 py-1 font-mono text-[11px] text-white placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-950"
                  style={{ backgroundColor: accentHex }}
                >
                  Mount
                </button>
              </div>
              {mcpError && <div className="font-mono text-[10px] text-amber-300">{mcpError}</div>}
            </form>

            <div className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase text-slate-400">Active Dynamic Apps</div>
              {dynamicWindows.length === 0 ? (
                <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3 font-mono text-[11px] text-slate-500">
                  No dynamic apps open yet. Speak or type any goal to generate one live.
                </div>
              ) : (
                dynamicWindows.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onFocusDynamicWindow?.(w.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-white/[0.08] bg-black/40 px-3 py-2 text-left hover:border-white/20"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-white">{w.title}</div>
                      <div className="font-mono text-[10px] text-slate-400">{w.subtitle}</div>
                    </div>
                    <span className="font-mono text-[9px] uppercase" style={{ color: w.accent }}>
                      {w.engine}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'activity' && (
          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3 font-mono text-[10px]">
            {events.length === 0 ? (
              <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3 text-slate-500">
                AG-UI event stream ready. Every AI app generation and action emits live events here.
              </div>
            ) : (
              events.map((ev) => (
                <div key={ev.id} className="rounded-lg border border-white/[0.07] bg-black/40 px-2.5 py-1.5">
                  <div className="flex items-center justify-between">
                    <span style={{ color: accentHex }}>{ev.type}</span>
                    <span className="text-slate-500">
                      {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-slate-300">{ev.label}</div>
                </div>
              ))
            )}
          </div>
        )}
      </aside>
    </>
  )
}

export default SpatialCopilotDrawer
