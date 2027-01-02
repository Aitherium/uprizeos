'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ThemePaletteId } from './native-bridge'
import type { BasicWindowId } from './uprize-basic-windows'
import type { A2aStudioTab } from './a2a-mcp-studio-window'
import type { OccupySaasTab } from './occupysaas-suite-window'
import { openawFetch } from './openaw-cloud-bridge'
import { isPlatformBridgeAvailable, platformFetch } from './platform-bridge'

const OPENAW_PUBLIC_ORIGIN = 'https://www.openaw.org'

function normalizeAiSources(raw: unknown): Array<{ title: string; url: string; snippet: string }> {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const r = item as Record<string, unknown>
      const url = String(r.url || r.href || '').trim()
      const title = String(r.title || r.name || url || 'Source').trim()
      const snippet = String(r.snippet || r.summary || r.description || r.detail || '').trim()
      if (!title && !url && !snippet) return null
      return { title, url, snippet }
    })
    .filter((x): x is { title: string; url: string; snippet: string } => Boolean(x))
}

interface AgentStepEntry {
  hop: number
  agent: string
  status: string
  runtime?: string
  title?: string
  output: string
}

interface RelayAiResult {
  ok: true
  answer: string
  results: Array<{ title: string; url: string; snippet: string }>
  model?: string
  agentMode?: boolean
  agentSteps?: AgentStepEntry[]
  hops?: string[]
}

function isRealtimeRefusalText(txt: string): boolean {
  return /\b(?:cannot|can't|unable to|don't have access to|do not have access to)\s+(?:provide|access|browse|retrieve|give)?\s*(?:real-?time|live|current|up-to-date)\b/i.test(
    String(txt || ''),
  )
}

function normalizeAgentSteps(raw: unknown): AgentStepEntry[] {
  if (!Array.isArray(raw)) return []
  const out: AgentStepEntry[] = []
  raw.forEach((s, idx) => {
    if (!s || typeof s !== 'object') return
    const r = s as Record<string, unknown>
    const output = String(r.output || r.output_text || r.summary || '').trim()
    out.push({
      hop: Number(r.hop) || idx + 1,
      agent: String(r.agent || '@aither').trim(),
      status: String(r.status || 'completed').trim(),
      ...(r.runtime ? { runtime: String(r.runtime).trim() } : {}),
      ...(r.title ? { title: String(r.title).trim() } : {}),
      output: output || 'Completed step.',
    })
  })
  return out
}

function stripVerbPreamble(raw: string): string {
  return (
    String(raw || '')
      .replace(/^(?:summarize|compare|provide|give|recommend|answer|create|find|search|check)\b[^:]{0,90}:\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 220) || String(raw || '').trim().slice(0, 220)
  )
}

async function relayParentOpenawAi(
  promptText: string,
  verb: string,
  needWebSearch: boolean,
  opts?: { agentMode?: boolean; searchQuery?: string; workspaceSlug?: string },
): Promise<RelayAiResult | null> {
  if (typeof window === 'undefined' || window.self === window.top || !window.parent) return null
  const relayId = `hwe_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  const agentMode = Boolean(opts?.agentMode)
  const searchQuery = String(opts?.searchQuery || stripVerbPreamble(promptText)).trim()
  return new Promise((resolve) => {
    let done = false
    const finish = (val: RelayAiResult | null) => {
      if (done) return
      done = true
      window.clearTimeout(timer)
      window.removeEventListener('message', onParentMsg)
      resolve(val)
    }
    const onParentMsg = (ev: MessageEvent) => {
      const msg = ev.data as Record<string, unknown> | null
      if (!msg || typeof msg !== 'object' || msg.type !== 'openaw:ai_result' || msg.requestId !== relayId) return
      if (msg.ok === false) {
        finish(null)
        return
      }
      const answer = String(msg.text || msg.answer || msg.reply || msg.summary || '').trim()
      const results = normalizeAiSources(msg.sources || msg.results || msg.items)
      const agentSteps = normalizeAgentSteps(msg.agentSteps)
      const hops = Array.isArray(msg.hops) ? msg.hops.map((h) => String(h)) : undefined
      if (!answer && results.length === 0 && agentSteps.length === 0) {
        finish(null)
        return
      }
      if (needWebSearch && results.length === 0 && isRealtimeRefusalText(answer)) {
        finish(null)
        return
      }
      finish({
        ok: true,
        answer,
        results,
        model: msg.model ? String(msg.model) : agentMode ? 'Agent Mode · openAW' : 'openAW',
        agentMode: Boolean(msg.agentMode || agentMode),
        agentSteps: agentSteps.length ? agentSteps : undefined,
        hops,
      })
    }
    const timer = window.setTimeout(() => finish(null), agentMode ? 45000 : 28000)
    window.addEventListener('message', onParentMsg)
    try {
      window.parent.postMessage(
        {
          type: 'openaw:ai_generate',
          requestId: relayId,
          prompt: promptText,
          searchQuery,
          verb,
          needWebSearch,
          agentMode,
          ...(opts?.workspaceSlug ? { workspaceSlug: opts.workspaceSlug } : {}),
        },
        '*',
      )
    } catch {
      finish(null)
    }
  })
}

async function fetchDirectOpenawAi(
  promptText: string,
  needWebSearch: boolean,
  opts?: { agentMode?: boolean; searchQuery?: string; verb?: string },
): Promise<{
  ok: boolean
  answer: string
  results: Array<{ title: string; url: string; snippet: string }>
  model?: string
  agentMode?: boolean
  agentSteps?: AgentStepEntry[]
  hops?: string[]
  error?: string
}> {
  const agentMode = Boolean(opts?.agentMode)
  const cleanTopic = String(opts?.searchQuery || stripVerbPreamble(promptText)).trim()
  const reqs: Promise<{ kind: 'ask' | 'search' | 'research'; status: number; data: Record<string, unknown> | null }>[] = []
  if (agentMode) {
    reqs.push(
      fetch(`${OPENAW_PUBLIC_ORIGIN}/api/research`, {
        method: 'POST',
        mode: 'cors',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: cleanTopic, depth: 'quick' }),
        signal: AbortSignal.timeout(28000),
      })
        .then(async (r) => ({ kind: 'research' as const, status: r.status, data: (await r.json().catch(() => null)) as Record<string, unknown> | null }))
        .catch(() => ({ kind: 'research' as const, status: 0, data: null })),
    )
  } else {
    reqs.push(
      fetch(`${OPENAW_PUBLIC_ORIGIN}/api/ask`, {
        method: 'POST',
        mode: 'cors',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ prompt: promptText, query: promptText, searchQuery: cleanTopic, needWebSearch }),
        signal: AbortSignal.timeout(22000),
      })
        .then(async (r) => ({ kind: 'ask' as const, status: r.status, data: (await r.json().catch(() => null)) as Record<string, unknown> | null }))
        .catch(() => ({ kind: 'ask' as const, status: 0, data: null })),
    )
  }
  if (needWebSearch) {
    reqs.push(
      fetch(`${OPENAW_PUBLIC_ORIGIN}/api/search`, {
        method: 'POST',
        mode: 'cors',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: cleanTopic, max_results: 6, synthesize: true }),
        signal: AbortSignal.timeout(18000),
      })
        .then(async (r) => ({ kind: 'search' as const, status: r.status, data: (await r.json().catch(() => null)) as Record<string, unknown> | null }))
        .catch(() => ({ kind: 'search' as const, status: 0, data: null })),
    )
  }
  const settled = await Promise.all(reqs)
  const askHit = settled.find((x) => x.kind === 'ask')
  const resHit = settled.find((x) => x.kind === 'research')
  const searchHit = settled.find((x) => x.kind === 'search')
  const aDoc = askHit && askHit.status >= 200 && askHit.status < 300 ? askHit.data : null
  const rDoc = resHit && resHit.status >= 200 && resHit.status < 300 ? resHit.data : null
  const sDoc = searchHit && searchHit.status >= 200 && searchHit.status < 300 ? searchHit.data : null
  const rawPrimary = String(
    rDoc?.answer || rDoc?.synthesis || rDoc?.summary || rDoc?.report || aDoc?.answer || aDoc?.text || aDoc?.reply || aDoc?.summary || '',
  ).trim()
  const searchSynth = String(sDoc?.answer || sDoc?.summary || '').trim()
  const answer = !rawPrimary || (needWebSearch && isRealtimeRefusalText(rawPrimary)) ? searchSynth : rawPrimary
  const results = normalizeAiSources(
    (Array.isArray(rDoc?.results) && rDoc.results.length ? rDoc.results : null) ||
      (Array.isArray(rDoc?.sources) && rDoc.sources.length ? rDoc.sources : null) ||
      (Array.isArray(aDoc?.sources) && aDoc.sources.length ? aDoc.sources : null) ||
      (Array.isArray(sDoc?.results) && sDoc.results.length ? sDoc.results : null) ||
      (Array.isArray(aDoc?.results) ? aDoc.results : null) ||
      (Array.isArray(sDoc?.items) ? sDoc.items : []),
  )
  if (answer || results.length > 0) {
    const agentName = opts?.verb === 'fix' || opts?.verb === 'create' ? '@demiurge' : '@lyra'
    return {
      ok: true,
      answer,
      results,
      model: agentMode ? `Agent Research · ${agentName}` : String(aDoc?.model || sDoc?.engine || 'openaw.org'),
      ...(agentMode
        ? {
            agentMode: true,
            hops: [agentName],
            agentSteps: [
              {
                hop: 1,
                agent: agentName,
                status: 'completed',
                runtime: 'openaw:deep-research',
                title: cleanTopic.slice(0, 80),
                output: answer || `Synthesized ${results.length} live web sources.`,
              },
            ],
          }
        : {}),
    }
  }
  const errStatus = resHit?.status || askHit?.status || searchHit?.status || 0
  const errMsg =
    String(
      (resHit?.data?.error as Record<string, unknown> | undefined)?.message ||
        (askHit?.data?.error as Record<string, unknown> | undefined)?.message ||
        (searchHit?.data?.error as Record<string, unknown> | undefined)?.message ||
        '',
    ).trim() ||
    (askHit?.status === 401 || searchHit?.status === 401 || resHit?.status === 401
      ? 'Sign in to openAW to continue live search & Agent Mode.'
      : errStatus >= 500
        ? 'openAW live search is temporarily busy — please try again in a moment.'
        : 'Could not reach openAW live search right now — check your connection and try again.')
  return { ok: false, answer: '', results: [], error: errMsg }
}

export interface HearthWebEmbedProps {
  tier: 'hearth' | 'aitheros'
  appearance: ThemePaletteId
  org: string
  isEmbedded?: boolean
  hidePrompt?: boolean
  onOpenBasicWindow: (id: BasicWindowId, url?: string) => void
  onOpenA2aStudio: (tab: A2aStudioTab) => void
  onOpenOccupyHead: (tab: OccupySaasTab) => void
  onOpenSwarms: () => void
  onRunAiPrompt: (prompt: string, verb?: string) => void
  onOpenOnboarding: () => void
  onSwitchTier: (tier: 'hearth' | 'aitheros' | 'uprizeos' | 'fairies' | 'zen') => void
  /** Opens the right-hand COPILOT drawer directly when `openaw:launch_app` requests `awcopilot`. */
  onOpenCopilot?: () => void
  /** Launches native `awcode` locally via `/api/awcode/launch` or opens AwCode Connect/Setup on static web. */
  onLaunchAwcode?: (opts?: { install?: boolean }) => void | Promise<void>
}

export interface HearthLaunchAppHandlers {
  tier: 'hearth' | 'aitheros'
  onOpenBasicWindow: (id: BasicWindowId, url?: string) => void
  onOpenA2aStudio: (tab: A2aStudioTab) => void
  onOpenOccupyHead: (tab: OccupySaasTab) => void
  onOpenSwarms: () => void
  onRunAiPrompt: (prompt: string, verb?: string) => void
  onOpenOnboarding: () => void
  onOpenCopilot?: () => void
  onLaunchAwcode?: (opts?: { install?: boolean }) => void | Promise<void>
  platformBridgeAvailable?: () => boolean
  launchAwcodeLocal?: (opts: { tier: 'hearth' | 'aitheros'; install: boolean }) => Promise<{ ok: boolean }>
}

/**
 * Routes `openaw:launch_app` and `openaw:action` (`app.open`) requests coming from the
 * embedded `/hearth/` desktop into native UprizeOS windows, the right-hand COPILOT drawer,
 * or the local `/api/awcode/launch` bridge (falling back cleanly to Connect Workspace setup).
 */
export async function dispatchHearthLaunchApp(
  appRaw: string,
  opts: { url?: string; install?: boolean; prompt?: string },
  handlers: HearthLaunchAppHandlers,
): Promise<'copilot' | 'awcode_local' | 'awcode_connect' | 'window' | 'studio' | 'ignored'> {
  const appName = String(appRaw || '').trim().toLowerCase()
  const url = opts.url ? String(opts.url) : undefined

  if (appName === 'awcopilot' || appName === 'copilot') {
    if (handlers.onOpenCopilot) {
      handlers.onOpenCopilot()
      return 'copilot'
    }
    handlers.onOpenA2aStudio('mcp')
    return 'studio'
  }

  if (appName === 'awcode' || appName === 'opencopilot' || appName === 'forge-ide' || appName === 'ide') {
    const install = Boolean(opts.install)
    if (handlers.onLaunchAwcode) {
      await handlers.onLaunchAwcode({ install })
      const bridgeOn = handlers.platformBridgeAvailable ? handlers.platformBridgeAvailable() : isPlatformBridgeAvailable()
      return bridgeOn ? 'awcode_local' : 'awcode_connect'
    }
    const bridgeOn = handlers.platformBridgeAvailable ? handlers.platformBridgeAvailable() : isPlatformBridgeAvailable()
    if (bridgeOn) {
      const res = handlers.launchAwcodeLocal
        ? await handlers.launchAwcodeLocal({ tier: handlers.tier, install })
        : await platformFetch<Record<string, unknown>>('/api/awcode/launch', {
            method: 'POST',
            body: { tier: handlers.tier, install },
            timeoutMs: 12000,
          })
      if (res.ok) return 'awcode_local'
    }
    handlers.onOpenBasicWindow('connect_workspace')
    return 'awcode_connect'
  }

  if (appName === 'terminal' || appName === 'awsh') {
    handlers.onOpenBasicWindow('terminal')
    return 'window'
  }
  if (appName === 'files' || appName === 'strata' || appName === 'notes') {
    handlers.onOpenBasicWindow('files')
    return 'window'
  }
  if (appName === 'browser') {
    handlers.onOpenBasicWindow('browser', url)
    return 'window'
  }
  if (appName === 'photos' || appName === 'calendar') {
    if (url) handlers.onOpenBasicWindow('browser', url)
    else handlers.onRunAiPrompt(`Open interactive ${appName} workspace`, 'create')
    return 'window'
  }
  if (appName === 'settings' || appName === 'calm') {
    handlers.onOpenBasicWindow('settings')
    return 'window'
  }
  if (appName === 'openaw' || appName === 'openaw-commons') {
    handlers.onOpenBasicWindow('openaw')
    return 'window'
  }
  if (appName === 'proton' || appName === 'mail') {
    handlers.onOpenBasicWindow('proton')
    return 'window'
  }
  if (appName === 'mcp' || appName === 'persona' || appName === 'decisions') {
    handlers.onOpenA2aStudio(appName === 'decisions' ? 'hydra' : 'mcp')
    return 'studio'
  }
  if (appName === 'mission-control' || appName === 'swarms') {
    handlers.onOpenSwarms()
    return 'window'
  }
  if (appName === 'gidora' || appName === 'repos') {
    handlers.onOpenOccupyHead('gidora')
    return 'window'
  }
  if (appName === 'expeditions' || appName === 'build') {
    handlers.onRunAiPrompt(opts.prompt || 'Build an interactive A2UI developer workspace', 'create')
    return 'window'
  }
  if (appName === 'guide') {
    handlers.onOpenOnboarding()
    return 'window'
  }
  if (appName === 'connect' || appName === 'connect_workspace') {
    handlers.onOpenBasicWindow('connect_workspace')
    return 'window'
  }
  if (url) {
    handlers.onOpenBasicWindow('browser', url)
    return 'window'
  }
  return 'ignored'
}

function HearthWebEmbedImpl({
  tier,
  appearance,
  org,
  isEmbedded = false,
  hidePrompt = false,
  onOpenBasicWindow,
  onOpenA2aStudio,
  onOpenOccupyHead,
  onOpenSwarms,
  onRunAiPrompt,
  onOpenOnboarding,
  onSwitchTier,
  onOpenCopilot,
  onLaunchAwcode,
}: HearthWebEmbedProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const [frameReady, setFrameReady] = useState(false)

  const effectiveTheme = tier === 'hearth' ? 'hearth' : appearance === 'hearth' ? 'aither' : appearance

  const initialSrc = useMemo(() => {
    const qs = new URLSearchParams()
    qs.set('shell', tier)
    qs.set('embed', '1')
    qs.set('theme', effectiveTheme)
    if (org) qs.set('slug', org)
    if (hidePrompt) qs.set('hidePrompt', '1')
    return `/hearth/index.html?${qs.toString()}`
    // Keep iframe mounted across theme/org switches; live updates travel via postMessage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier])

  const syncEmbedState = useCallback(() => {
    const win = iframeRef.current?.contentWindow
    if (!win) return
    try {
      win.postMessage({ type: 'openaw:tier', tier, theme: effectiveTheme }, window.location.origin)
      win.postMessage({ type: 'openaw:embed_config', hidePrompt: Boolean(hidePrompt) }, window.location.origin)
    } catch {
      /* ignore */
    }
  }, [tier, effectiveTheme, hidePrompt])

  // Calm Obsidian DarkGlass reveal on tier switch with fast safety release
  useEffect(() => {
    setFrameReady(false)
    const releaseTimer = window.setTimeout(() => setFrameReady(true), 900)
    return () => window.clearTimeout(releaseTimer)
  }, [tier])

  // Sync live tier/theme/embed_config updates down into /hearth/
  useEffect(() => {
    syncEmbedState()
  }, [syncEmbedState, org])

  // Handle native OS actions / AI requests bubbled up from /hearth/
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onMsg = (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return
      const d = ev.data as {
        type?: string
        action?: string
        payload?: Record<string, unknown>
        requestId?: string
        prompt?: string
        verb?: string
        tier?: string
      } | null
      if (!d || typeof d !== 'object') return

      if (d.type === 'openaw:workspace_fetch' && d.requestId) {
        const reqId = String(d.requestId)
        const reqPath = String((d as { path?: string }).path || '')
        const validWorkspacePath =
          reqPath.startsWith('/api/') &&
          !reqPath.startsWith('//') &&
          !reqPath.includes('..') &&
          !/\\/.test(reqPath) &&
          !/%(?:2e|2f|5c|00)/i.test(reqPath) &&
          !/[\r\n\0\s]/.test(reqPath)
        if (!validWorkspacePath) {
          const target = iframeRef.current?.contentWindow
          if (target) {
            target.postMessage(
              {
                type: 'openaw:workspace_fetch_result',
                requestId: reqId,
                ok: false,
                status: 400,
                error: 'Invalid workspace_fetch path',
              },
              window.location.origin,
            )
          }
          return
        }
        const rawMethod = String((d as { method?: string }).method || 'GET').toUpperCase()
        const reqMethod = (rawMethod === 'POST' || rawMethod === 'PATCH' || rawMethod === 'PUT' || rawMethod === 'DELETE' ? rawMethod : 'GET') as 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
        const reqBody = (d as { body?: unknown }).body
        void openawFetch<Record<string, unknown>>(reqPath, {
          method: reqMethod,
          ...(reqBody !== undefined ? { body: reqBody } : {}),
        }).then((res) => {
          const target = iframeRef.current?.contentWindow
          if (!target) return
          target.postMessage(
            {
              type: 'openaw:workspace_fetch_result',
              requestId: reqId,
              ok: res.ok,
              status: res.status,
              data: res.data,
              error: res.error,
            },
            window.location.origin,
          )
        })
        return
      }

      if (d.type === 'openaw:open_workspace_tab') {
        if (window.self !== window.top && typeof window.parent?.postMessage === 'function') {
          try { window.parent.postMessage(d, '*') } catch { /* ignore */ }
        } else {
          const tab = String((d as { tab?: string }).tab || '').trim().toLowerCase()
          const app = String((d as { app?: string }).app || '').trim().toLowerCase()
          if (tab === 'terminal' || app === 'terminal') onOpenBasicWindow('terminal')
          else if (tab === 'files' || app === 'files' || tab === 'notes' || app === 'notes') onOpenBasicWindow('files')
          else if (tab === 'browser' || app === 'browser') onOpenBasicWindow('browser')
          else if (tab === 'settings' || app === 'settings') onOpenBasicWindow('settings')
          else if (tab === 'mcp' || app === 'mcp') onOpenA2aStudio('mcp')
          else if (d.prompt || (d as { title?: string }).title) {
            onRunAiPrompt(String(d.prompt || (d as { title?: string }).title), 'create')
          }
        }
        return
      }

      if (d.type === 'openaw:launch_app') {
        const appRaw = String((d as { app?: string }).app || d.payload?.app || '').trim()
        const url = (d as { url?: string }).url || (d.payload?.url ? String(d.payload.url) : undefined)
        const install = Boolean((d as { install?: boolean }).install || d.payload?.install)
        void dispatchHearthLaunchApp(
          appRaw,
          { url, install, prompt: d.prompt },
          {
            tier,
            onOpenBasicWindow,
            onOpenA2aStudio,
            onOpenOccupyHead,
            onOpenSwarms,
            onRunAiPrompt,
            onOpenOnboarding,
            onOpenCopilot,
            onLaunchAwcode,
          },
        )
        return
      }

      if (d.type === 'uprize:tier_changed' && d.tier) {
        const t = String(d.tier).trim().toLowerCase()
        if (t === 'hearth' || t === 'homeos' || t === 'hearthos') onSwitchTier('hearth')
        else if (t === 'aitheros') onSwitchTier('aitheros')
        else if (t === 'uprizeos') onSwitchTier('uprizeos')
        else if (t === 'fairies') onSwitchTier('fairies')
        else if (t === 'zen') onSwitchTier('zen')
        return
      }

      if (d.type === 'openaw:ai_generate' && d.requestId && d.prompt) {
        const reqId = String(d.requestId)
        const promptText = String(d.prompt)
        const verbStr = d.verb ? String(d.verb) : (d as { mode?: string }).mode ? String((d as { mode?: string }).mode) : 'research'
        const wantWeb = (d as { needWebSearch?: boolean }).needWebSearch !== false
        const agentMode = Boolean((d as { agentMode?: boolean }).agentMode)
        const searchQuery = String((d as { searchQuery?: string }).searchQuery || stripVerbPreamble(promptText)).trim()
        void (async () => {
          const fromParent = await relayParentOpenawAi(promptText, verbStr, wantWeb, {
            agentMode,
            searchQuery,
            workspaceSlug: org || undefined,
          })
          const liveRes = fromParent || (await fetchDirectOpenawAi(promptText, wantWeb, { agentMode, searchQuery, verb: verbStr }))
          const target = iframeRef.current?.contentWindow
          if (!target) return
          if (liveRes.ok && (liveRes.answer || liveRes.results.length > 0 || (liveRes.agentSteps && liveRes.agentSteps.length > 0))) {
            target.postMessage(
              {
                type: 'openaw:ai_result',
                requestId: reqId,
                ok: true,
                agentMode: Boolean(liveRes.agentMode || agentMode),
                answer: liveRes.answer,
                text: liveRes.answer,
                results: liveRes.results,
                sources: liveRes.results,
                agentSteps: liveRes.agentSteps || [],
                hops: liveRes.hops || [],
                model: liveRes.model || (agentMode ? 'Agent Mode · openAW' : 'openAW'),
              },
              window.location.origin,
            )
          } else {
            target.postMessage(
              {
                type: 'openaw:ai_result',
                requestId: reqId,
                ok: false,
                error: ('error' in liveRes && liveRes.error) || 'Could not reach openAW live search right now — try again in a moment.',
              },
              window.location.origin,
            )
          }
        })()
        return
      }

      if (d.type === 'openaw:action' && d.action) {
        const act = String(d.action).trim().toLowerCase()
        const payload = d.payload || {}
        const appName = String(payload.app || '').trim().toLowerCase()
        const url = payload.url ? String(payload.url) : undefined

        if (act === 'shell.switch' && payload.target) {
          const t = String(payload.target).trim().toLowerCase()
          if (t === 'hearth' || t === 'homeos' || t === 'hearthos') onSwitchTier('hearth')
          else if (t === 'aitheros') onSwitchTier('aitheros')
          else if (t === 'uprizeos') onSwitchTier('uprizeos')
          else if (t === 'fairies') onSwitchTier('fairies')
          else if (t === 'zen') onSwitchTier('zen')
          return
        }
        if (act === 'app.open' || appName) {
          void dispatchHearthLaunchApp(
            appName,
            { url, install: Boolean(payload.install), prompt: d.prompt },
            {
              tier,
              onOpenBasicWindow,
              onOpenA2aStudio,
              onOpenOccupyHead,
              onOpenSwarms,
              onRunAiPrompt,
              onOpenOnboarding,
              onOpenCopilot,
              onLaunchAwcode,
            },
          )
        }
      }
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [tier, org, onLaunchAwcode, onOpenA2aStudio, onOpenBasicWindow, onOpenCopilot, onOpenOccupyHead, onOpenOnboarding, onOpenSwarms, onRunAiPrompt, onSwitchTier])

  const accentColor = tier === 'hearth' ? '#f5a642' : '#38bdf8'

  return (
    <div
      data-hearth-web-embed="true"
      data-hearth-shell={tier}
      data-embedded={isEmbedded ? 'true' : 'false'}
      style={{ contain: 'layout paint' }}
      className="pointer-events-auto relative h-full w-full overflow-hidden bg-[var(--dg-bg-deep,#07080b)]"
    >
      <iframe
        ref={iframeRef}
        data-hearth-iframe="true"
        src={initialSrc}
        title={tier === 'aitheros' ? 'AitherOS Living Seed Desktop' : 'HearthOS Living Seed Desktop'}
        onLoad={() => {
          syncEmbedState()
          setFrameReady(true)
        }}
        className="h-full w-full border-0 bg-transparent"
        allow="clipboard-read; clipboard-write"
      />
      <div
        data-hearth-loading-veil="true"
        aria-hidden={frameReady}
        className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[var(--dg-bg-deep,#07080b)] transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          frameReady ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          backgroundImage: `radial-gradient(640px 280px at 50% 0%, ${accentColor}16, transparent 70%)`,
        }}
      >
        <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)]/94 px-4 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md">
          <span
            className="h-2 w-2 animate-pulse rounded-full"
            style={{ backgroundColor: accentColor }}
          />
          <span className="text-xs font-medium tracking-[-0.01em] text-[var(--dg-fg,#f1f5f9)]">
            {tier === 'aitheros' ? 'Opening AitherOS…' : 'Opening HearthOS…'}
          </span>
        </div>
      </div>
    </div>
  )
}

export const HearthWebEmbed = memo(HearthWebEmbedImpl)
export default HearthWebEmbed
