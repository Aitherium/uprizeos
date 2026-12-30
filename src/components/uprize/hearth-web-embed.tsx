'use client'

import { useEffect, useMemo, useRef } from 'react'
import type { ThemePaletteId } from './native-bridge'
import type { BasicWindowId } from './uprize-basic-windows'
import type { A2aStudioTab } from './a2a-mcp-studio-window'
import type { OccupySaasTab } from './occupysaas-suite-window'
import { openawFetch } from './openaw-cloud-bridge'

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

async function relayParentOpenawAi(
  promptText: string,
  verb: string,
  needWebSearch: boolean,
): Promise<{ ok: true; answer: string; results: Array<{ title: string; url: string; snippet: string }>; model?: string } | null> {
  if (typeof window === 'undefined' || window.self === window.top || !window.parent) return null
  const relayId = `hwe_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  return new Promise((resolve) => {
    let done = false
    const finish = (
      val: { ok: true; answer: string; results: Array<{ title: string; url: string; snippet: string }>; model?: string } | null,
    ) => {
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
      if (!answer && results.length === 0) {
        finish(null)
        return
      }
      finish({ ok: true, answer, results, model: msg.model ? String(msg.model) : 'openAW' })
    }
    const timer = window.setTimeout(() => finish(null), 28000)
    window.addEventListener('message', onParentMsg)
    try {
      window.parent.postMessage(
        {
          type: 'openaw:ai_generate',
          requestId: relayId,
          prompt: promptText,
          verb,
          needWebSearch,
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
): Promise<{ ok: boolean; answer: string; results: Array<{ title: string; url: string; snippet: string }>; model?: string; error?: string }> {
  const reqs: Promise<{ kind: 'ask' | 'search'; status: number; data: Record<string, unknown> | null }>[] = [
    fetch(`${OPENAW_PUBLIC_ORIGIN}/api/ask`, {
      method: 'POST',
      mode: 'cors',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ prompt: promptText, query: promptText, needWebSearch }),
      signal: AbortSignal.timeout(22000),
    })
      .then(async (r) => ({ kind: 'ask' as const, status: r.status, data: (await r.json().catch(() => null)) as Record<string, unknown> | null }))
      .catch(() => ({ kind: 'ask' as const, status: 0, data: null })),
  ]
  if (needWebSearch) {
    reqs.push(
      fetch(`${OPENAW_PUBLIC_ORIGIN}/api/search`, {
        method: 'POST',
        mode: 'cors',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: promptText, max_results: 6, synthesize: true }),
        signal: AbortSignal.timeout(18000),
      })
        .then(async (r) => ({ kind: 'search' as const, status: r.status, data: (await r.json().catch(() => null)) as Record<string, unknown> | null }))
        .catch(() => ({ kind: 'search' as const, status: 0, data: null })),
    )
  }
  const settled = await Promise.all(reqs)
  const askHit = settled.find((x) => x.kind === 'ask')
  const searchHit = settled.find((x) => x.kind === 'search')
  const aDoc = askHit && askHit.status >= 200 && askHit.status < 300 ? askHit.data : null
  const sDoc = searchHit && searchHit.status >= 200 && searchHit.status < 300 ? searchHit.data : null
  const answer = String(
    aDoc?.answer || aDoc?.text || aDoc?.reply || aDoc?.summary || sDoc?.answer || sDoc?.summary || '',
  ).trim()
  const results = normalizeAiSources(
    (Array.isArray(aDoc?.sources) && aDoc.sources.length ? aDoc.sources : null) ||
      (Array.isArray(sDoc?.results) && sDoc.results.length ? sDoc.results : null) ||
      (Array.isArray(aDoc?.results) ? aDoc.results : null) ||
      (Array.isArray(sDoc?.items) ? sDoc.items : []),
  )
  if (answer || results.length > 0) {
    return {
      ok: true,
      answer,
      results,
      model: String(aDoc?.model || sDoc?.engine || 'openaw.org'),
    }
  }
  const errMsg =
    String(
      (askHit?.data?.error as Record<string, unknown> | undefined)?.message ||
        (searchHit?.data?.error as Record<string, unknown> | undefined)?.message ||
        '',
    ).trim() ||
    (askHit?.status === 401 || searchHit?.status === 401
      ? 'Sign in to openAW to continue live search & AI synthesis.'
      : `Live openAW search unavailable (HTTP ${askHit?.status || searchHit?.status || 'network'}).`)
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
}

export function HearthWebEmbed({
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
}: HearthWebEmbedProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)

  const effectiveTheme = tier === 'hearth' ? 'hearth' : appearance === 'hearth' ? 'aither' : appearance

  const initialSrc = useMemo(() => {
    const qs = new URLSearchParams()
    qs.set('shell', tier)
    qs.set('embed', '1')
    qs.set('theme', effectiveTheme)
    if (org) qs.set('slug', org)
    if (hidePrompt) qs.set('hidePrompt', '1')
    return `/hearth/?${qs.toString()}`
    // Keep iframe mounted across theme/org switches; live updates travel via postMessage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier])

  // Sync live tier/theme/embed_config updates down into /hearth/
  useEffect(() => {
    const win = iframeRef.current?.contentWindow
    if (!win) return
    try {
      win.postMessage({ type: 'openaw:tier', tier, theme: effectiveTheme }, window.location.origin)
      win.postMessage({ type: 'openaw:embed_config', hidePrompt: Boolean(hidePrompt) }, window.location.origin)
    } catch {
      /* ignore */
    }
  }, [tier, effectiveTheme, org, hidePrompt])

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
          else if (tab === 'files' || app === 'files') onOpenBasicWindow('files')
          else if (tab === 'mcp' || app === 'mcp') onOpenA2aStudio('mcp')
          else if (d.prompt || (d as { title?: string }).title) {
            onRunAiPrompt(String(d.prompt || (d as { title?: string }).title), 'create')
          }
        }
        return
      }

      if (d.type === 'uprize:tier_changed' && d.tier) {
        const t = String(d.tier).trim().toLowerCase()
        if (t === 'hearth' || t === 'homeos') onSwitchTier('hearth')
        else if (t === 'aitheros') onSwitchTier('aitheros')
        else if (t === 'uprizeos') onSwitchTier('uprizeos')
        else if (t === 'fairies') onSwitchTier('fairies')
        else if (t === 'zen') onSwitchTier('zen')
        return
      }

      if (d.type === 'openaw:ai_generate' && d.requestId && d.prompt) {
        const reqId = String(d.requestId)
        const promptText = String(d.prompt)
        const verbStr = d.verb ? String(d.verb) : 'research'
        const wantWeb = (d as { needWebSearch?: boolean }).needWebSearch !== false
        void (async () => {
          const fromParent = await relayParentOpenawAi(promptText, verbStr, wantWeb)
          const liveRes = fromParent || (await fetchDirectOpenawAi(promptText, wantWeb))
          const target = iframeRef.current?.contentWindow
          if (!target) return
          if (liveRes.ok && (liveRes.answer || liveRes.results.length > 0)) {
            target.postMessage(
              {
                type: 'openaw:ai_result',
                requestId: reqId,
                ok: true,
                answer: liveRes.answer,
                text: liveRes.answer,
                results: liveRes.results,
                sources: liveRes.results,
                model: liveRes.model || 'openAW',
              },
              window.location.origin,
            )
          } else {
            target.postMessage(
              {
                type: 'openaw:ai_result',
                requestId: reqId,
                ok: false,
                error: ('error' in liveRes && liveRes.error) || 'Live search & AI synthesis unavailable right now.',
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
          if (t === 'hearth' || t === 'homeos') onSwitchTier('hearth')
          else if (t === 'aitheros') onSwitchTier('aitheros')
          else if (t === 'uprizeos') onSwitchTier('uprizeos')
          else if (t === 'fairies') onSwitchTier('fairies')
          else if (t === 'zen') onSwitchTier('zen')
          return
        }
        if (act === 'app.open' || appName) {
          if (appName === 'terminal' || appName === 'awsh') onOpenBasicWindow('terminal')
          else if (appName === 'files' || appName === 'strata') onOpenBasicWindow('files')
          else if (appName === 'browser' || appName === 'photos' || appName === 'calendar') {
            if (url) onOpenBasicWindow('browser', url)
            else onRunAiPrompt(`Open interactive ${appName} workspace`, 'create')
          } else if (appName === 'settings' || appName === 'calm') onOpenBasicWindow('settings')
          else if (appName === 'openaw' || appName === 'openaw-commons') onOpenBasicWindow('openaw')
          else if (appName === 'proton' || appName === 'mail') onOpenBasicWindow('proton')
          else if (appName === 'awcopilot' || appName === 'persona' || appName === 'decisions') {
            onOpenA2aStudio(appName === 'decisions' ? 'hydra' : 'mcp')
          } else if (appName === 'mission-control' || appName === 'swarms') {
            onOpenSwarms()
          } else if (appName === 'gidora' || appName === 'repos') {
            onOpenOccupyHead('gidora')
          } else if (appName === 'expeditions' || appName === 'build') {
            onRunAiPrompt('Build an interactive A2UI developer workspace', 'create')
          } else if (appName === 'guide') {
            onOpenOnboarding()
          } else if (url) {
            onOpenBasicWindow('browser', url)
          }
        }
      }
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [onOpenA2aStudio, onOpenBasicWindow, onOpenOccupyHead, onOpenOnboarding, onOpenSwarms, onRunAiPrompt, onSwitchTier])

  return (
    <div
      data-hearth-web-embed="true"
      data-hearth-shell={tier}
      data-embedded={isEmbedded ? 'true' : 'false'}
      className="pointer-events-auto relative h-full w-full overflow-hidden bg-transparent"
    >
      <iframe
        ref={iframeRef}
        src={initialSrc}
        title={tier === 'aitheros' ? 'AitherOS Living Seed Desktop' : 'HomeOS Living Seed Desktop'}
        className="h-full w-full border-0 bg-transparent"
        allow="clipboard-read; clipboard-write"
      />
    </div>
  )
}
