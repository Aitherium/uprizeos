'use client'

import { useEffect, useMemo, useRef } from 'react'
import type { ThemePaletteId } from './native-bridge'
import type { BasicWindowId } from './uprize-basic-windows'
import type { A2aStudioTab } from './a2a-mcp-studio-window'
import type { OccupySaasTab } from './occupysaas-suite-window'
import { requestUprizeGenerateUi } from './static-client-fallback'
import { openawFetch } from './openaw-cloud-bridge'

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
        void requestUprizeGenerateUi({
          prompt: promptText,
          verb: d.verb ? String(d.verb) : 'research',
        }).then((res) => {
          const target = iframeRef.current?.contentWindow
          if (!target) return
          target.postMessage(
            {
              type: 'openaw:ai_result',
              requestId: reqId,
              ok: res.ok,
              answer: res.subtitle || res.title,
              text: res.subtitle || res.title,
              html: res.htmlSource,
              a2uiSource: res.a2uiSource,
              title: res.title,
            },
            window.location.origin,
          )
        })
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
