'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UNIVERSAL + CONNECT WORKSPACE OS WINDOW

   Aitherium Engineering Dark Glass floating OS window for connecting:
     Tab 1 · Aither Stack — Native awdk (:8099), awsh (:8362), awnode (:8150/:8126),
             and awdaemons (:8182/:47931) fleet probe & 1-click stack binding +
             sovereign daemon health strip & copyable --stack / install commands.
     Tab 2 · Coding Agents — Google Antigravity, Claude Code, Codex, Cursor,
             Windsurf, Hermes (1-click auto-wire on awnix0 or instant copyable
             command + .mcp.json / TOML / YAML on public static web) + live
             two-way connected sessions.
     Tab 3 · Remote MCPs — Streamable-HTTP MCP URLs + presets (Linear, Notion,
             Figma, Stripe, Sentry, GitHub), OAuth 2.1 PKCE / AitherSecrets,
             agent capability envelope binding, Read-Auto vs Write-Gated counts.
     Tab 4 · Local PC & mcp.json — Paste mcp.json (npx/uvx stdio servers with
             awrun + awwall confinement & env_keys-only secret hygiene) +
             a30.link RFC 8628 device-code pairing card.
     Tab 5 · External Agents (A2A / ACP) — Register /.well-known/agent.json or
             local ACP agent with tight allowed_namespaces + <=4 Read-Auto hops
             and fail-closed Write-Gated Decision Cards.

   Design Doctrine: Inter + JetBrains Mono, canonical --dg-* live theme tokens,
   14px monochrome Lucide icons (strokeWidth=1.6), hairline tables, underline
   tabs, single-CTA discipline, zero emojis, zero pill-spam, zero teal/cyan,
   zero localhost probing on public static hosts.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bot,
  Check,
  Code2,
  Copy,
  Cpu,
  Download,
  FileJson,
  Globe,
  Laptop,
  Layers,
  Link2,
  Loader2,
  Package,
  Plug,
  RefreshCw,
  Server,
  Shield,
  Terminal,
  Trash2,
  Wrench,
  X,
} from 'lucide-react'
import {
  AGENT_CAPABILITY_ENVELOPES,
  AITHER_STACK_INSTALL_COMMAND,
  buildHarnessConnectCommands,
  classifyMcpToolAccess,
  connectAitherStack,
  connectCodingHarness,
  fetchConnectStack,
  fetchConnectStatus,
  getStaticConnectStack,
  getStaticConnectStatus,
  isPlatformBridgeAvailable,
  MCP_MAX_READ_HOPS,
  MCP_META_TOOLS,
  parseMcpJsonSnippet,
  registerByoMcp,
  registerExternalAgent,
  REMOTE_MCP_PRESETS,
  removeConnectedResource,
  sanitizeWorkspaceSlug,
  validateRemoteHttpsUrl,
  type AitherStackComponentId,
  type AitherStackComponentInfo,
  type ConnectedAgentRecord,
  type ConnectedMcpRecord,
  type ConnectHarnessId,
  type ConnectHarnessInfo,
  type ConnectStackResponse,
  type ConnectStatusResponse,
  type RemoteMcpPreset,
} from './platform-bridge'

export type ConnectWorkspaceTab =
  | 'aither_stack'
  | 'harnesses'
  | 'remote_mcp'
  | 'local_mcp'
  | 'external_agents'

export interface ConnectWorkspaceWindowProps {
  workspace?: string
  accentHex?: string
  initialTab?: ConnectWorkspaceTab
  aitherStack?: ConnectStackResponse | null
  onTabChange?: (tab: ConnectWorkspaceTab) => void
  onOpenMcpStudio?: () => void
  onOpenTerminal?: () => void
}

const SAMPLE_LOCAL_MCP_JSON = JSON.stringify(
  {
    mcpServers: {
      filesystem: {
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-filesystem', '~/workspace'],
      },
      'sqlite-local': {
        command: 'uvx',
        args: ['mcp-server-sqlite', '--db-path', './local.db'],
        env: {
          READ_ONLY: 'true',
        },
      },
    },
  },
  null,
  2,
)

function StatusDot({ online, warn }: { online?: boolean; warn?: boolean }) {
  return (
    <span
      className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
      style={{
        backgroundColor: online
          ? 'var(--dg-accent, #38bdf8)'
          : warn
            ? 'var(--dg-warn, #f5a642)'
            : 'var(--dg-muted, #64748b)',
      }}
    />
  )
}

function StackComponentIcon({ id }: { id: AitherStackComponentId }) {
  const cls = 'h-3.5 w-3.5 shrink-0 text-[var(--dg-muted,#64748b)]'
  switch (id) {
    case 'awdk':
      return <Package className={cls} strokeWidth={1.6} />
    case 'awsh':
      return <Terminal className={cls} strokeWidth={1.6} />
    case 'awnode':
      return <Cpu className={cls} strokeWidth={1.6} />
    case 'awdaemons':
      return <Server className={cls} strokeWidth={1.6} />
  }
}

function normalizeAntigravityPath(h: ConnectHarnessInfo): string {
  if (h.id === 'antigravity' && (!h.config_path || h.config_path === '~/.gemini/config/mcp_config.json')) {
    return '~/.gemini/antigravity/mcp_config.json'
  }
  return h.config_path || ''
}

export function ConnectWorkspaceWindow({
  workspace = 'openaw',
  accentHex,
  initialTab = 'aither_stack',
  aitherStack = null,
  onTabChange,
  onOpenMcpStudio,
  onOpenTerminal,
}: ConnectWorkspaceWindowProps) {
  const activeAccent = accentHex ? `var(--dg-accent, ${accentHex})` : 'var(--dg-accent, #38bdf8)'
  const surfaceBg = 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 72%, transparent)'
  const deepBg = 'var(--dg-bg-deep, #07080b)'

  const [wsSlug, setWsSlug] = useState<string>(() => sanitizeWorkspaceSlug(workspace))
  const [tab, setTab] = useState<ConnectWorkspaceTab>(initialTab)
  const [liveBridge, setLiveBridge] = useState(false)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ kind: 'ok' | 'info' | 'err'; text: string } | null>(null)

  const [status, setStatus] = useState<ConnectStatusResponse>(() => getStaticConnectStatus(workspace))
  const [stack, setStack] = useState<ConnectStackResponse>(() => aitherStack || getStaticConnectStack(workspace))
  const [expandedSnippet, setExpandedSnippet] = useState<ConnectHarnessId | null>(null)
  const [dryRunPreview, setDryRunPreview] = useState<string | null>(null)

  // Tab 2: Remote MCP form
  const [mcpName, setMcpName] = useState('')
  const [mcpUrl, setMcpUrl] = useState('')
  const [mcpAuthMode, setMcpAuthMode] = useState<'oauth2_pkce' | 'aither_secrets' | 'none'>('oauth2_pkce')
  const [mcpEnvelope, setMcpEnvelope] = useState('demiurge')
  const [mcpSampleTools, setMcpSampleTools] = useState<string[]>([])

  // Tab 3: Local mcp.json paste
  const [localJsonInput, setLocalJsonInput] = useState('')

  // Tab 4: External A2A / ACP Agent form
  const [agentName, setAgentName] = useState('')
  const [agentProtocol, setAgentProtocol] = useState<'a2a' | 'acp'>('a2a')
  const [agentCardUrl, setAgentCardUrl] = useState('')
  const [agentCommand, setAgentCommand] = useState('')
  const [agentNamespaces, setAgentNamespaces] = useState('docs.*, search.*')
  const [agentMaxHops, setAgentMaxHops] = useState<number>(4)

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    setWsSlug(sanitizeWorkspaceSlug(workspace))
  }, [workspace])

  const selectTab = (next: ConnectWorkspaceTab) => {
    setTab(next)
    onTabChange?.(next)
  }

  const copyText = useCallback(async (key: string, text: string, label: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      }
      setCopiedKey(key)
      setBanner({ kind: 'ok', text: `Copied ${label}.` })
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800)
    } catch {
      setBanner({ kind: 'info', text: `Ready to copy ${label}: ${text.slice(0, 80)}` })
    }
  }, [])

  const refreshStatus = useCallback(async (targetWs = wsSlug) => {
    const cleanWs = sanitizeWorkspaceSlug(targetWs)
    if (!isPlatformBridgeAvailable()) {
      setLiveBridge(false)
      setStack(aitherStack && aitherStack.workspace === cleanWs ? aitherStack : getStaticConnectStack(cleanWs))
      setStatus((prev) => {
        const nextBase = getStaticConnectStatus(cleanWs)
        // Preserve user's locally staged items in web preview session
        return {
          ...nextBase,
          connected_mcps: prev.workspace === cleanWs ? prev.connected_mcps : [],
          connected_agents: prev.workspace === cleanWs ? prev.connected_agents : [],
        }
      })
      return
    }
    setLoading(true)
    try {
      const [statusRes, stackRes] = await Promise.all([
        fetchConnectStatus(cleanWs),
        fetchConnectStack(cleanWs),
      ])
      let bridgeOk = false
      if (statusRes.ok && statusRes.data && Array.isArray(statusRes.data.harnesses)) {
        setStatus(statusRes.data)
        bridgeOk = true
      } else {
        setStatus(getStaticConnectStatus(cleanWs))
      }
      if (stackRes.ok && stackRes.data && Array.isArray(stackRes.data.components)) {
        setStack(stackRes.data)
        bridgeOk = true
      } else {
        setStack(aitherStack && aitherStack.workspace === cleanWs ? aitherStack : getStaticConnectStack(cleanWs))
      }
      setLiveBridge(bridgeOk)
    } finally {
      setLoading(false)
    }
  }, [aitherStack, wsSlug])

  useEffect(() => {
    void refreshStatus(wsSlug)
  }, [refreshStatus, wsSlug])

  const handleStackAction = async (
    component: 'all' | AitherStackComponentId,
    action: 'connect' | 'disconnect' | 'probe' = 'connect',
  ) => {
    setBusy(`stack:${component}:${action}`)
    try {
      if (isPlatformBridgeAvailable()) {
        const res = await connectAitherStack(wsSlug, component, action)
        if (res.ok && res.data?.stack) {
          setStack(res.data.stack)
          setLiveBridge(true)
          const label = component === 'all' ? 'full Aither Stack' : component
          setBanner({
            kind: 'ok',
            text:
              action === 'probe'
                ? `Re-probed ${label}: ${res.data.stack.healthy_count}/${res.data.stack.total} live · ${res.data.stack.connected_count}/${res.data.stack.total} connected.`
                : action === 'disconnect'
                  ? `Disconnected ${label} from w/${wsSlug}.`
                  : `Bound ${label} to w/${wsSlug} (${res.data.stack.store_path || '~/.aither/stack_bindings.json'}, 0600, zero raw tokens).`,
          })
          return
        }
        setBanner({ kind: 'err', text: res.error || `Failed to ${action} ${component}.` })
        return
      }
      if (action === 'probe') {
        await refreshStatus(wsSlug)
        setBanner({ kind: 'info', text: `Cloud web view refreshed for w/${wsSlug} — run ${stack.stack_command} locally.` })
        return
      }
      const cmd =
        component === 'all'
          ? stack.stack_command || `adk connect w/${wsSlug} --stack`
          : `adk connect w/${wsSlug} --${component}`
      await copyText(`stack:${component}`, cmd, `${component === 'all' ? 'Aither Stack' : component} command`)
    } finally {
      setBusy(null)
    }
  }

  const handleAutoWire = async (harness: ConnectHarnessId | 'all', dryRun = false) => {
    setBusy(`wire:${harness}`)
    setDryRunPreview(null)
    try {
      if (isPlatformBridgeAvailable()) {
        const res = await connectCodingHarness(harness, wsSlug, dryRun)
        if (res.ok && res.data) {
          if (dryRun) {
            const firstPreview = res.data.results?.[0]?.preview || JSON.stringify(res.data.results, null, 2)
            setDryRunPreview(firstPreview)
            setBanner({ kind: 'info', text: `Dry-run diff generated for ${harness} (no files modified).` })
          } else {
            setBanner({
              kind: 'ok',
              text: `Connected ${harness} to ${res.data.mcp_url || status.mcp_url} (--routed, atomic backup saved).`,
            })
            await refreshStatus(wsSlug)
          }
          return
        }
        setBanner({ kind: 'err', text: res.error || `Failed to wire ${harness}.` })
        return
      }
      // On public static web: copy the exact command immediately
      const bundle = buildHarnessConnectCommands(wsSlug)
      const cmd = bundle.commands[harness]
      await copyText(`cmd:${harness}`, cmd, `${harness} connect command`)
    } finally {
      setBusy(null)
    }
  }

  const applyRemotePreset = (preset: RemoteMcpPreset) => {
    setMcpName(preset.name)
    setMcpUrl(preset.url)
    setMcpAuthMode(preset.auth_mode)
    setMcpEnvelope(preset.agent_envelope)
    setMcpSampleTools(preset.sample_tools)
  }

  const handleRegisterRemoteMcp = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = mcpName.trim()
    const urlCheck = validateRemoteHttpsUrl(mcpUrl)
    if (!cleanName) {
      setBanner({ kind: 'err', text: 'Enter a connector name.' })
      return
    }
    if (!urlCheck.ok || !urlCheck.url) {
      setBanner({ kind: 'err', text: urlCheck.error || 'Invalid remote HTTPS MCP URL.' })
      return
    }

    setBusy('register:remote')
    try {
      const tools =
        mcpSampleTools.length > 0
          ? mcpSampleTools
          : [`${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_list_items`, `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_create_item`]

      if (isPlatformBridgeAvailable()) {
        const res = await registerByoMcp({
          name: cleanName,
          transport: 'http',
          url: urlCheck.url,
          auth_mode: mcpAuthMode,
          workspace: wsSlug,
          agent_envelope: mcpEnvelope,
          tools,
        })
        if (res.ok) {
          setBanner({ kind: 'ok', text: `Connected remote MCP "${cleanName}" -> indexed into 2-hop routed search.` })
          setMcpName('')
          setMcpUrl('')
          setMcpSampleTools([])
          await refreshStatus(wsSlug)
          return
        }
        setBanner({ kind: 'err', text: res.error || 'Remote MCP registration failed.' })
        return
      }

      // Honest interactive preview registration on static web
      const classified = tools.map((t) => {
        const acc = classifyMcpToolAccess(t)
        return { name: t, access: acc, requires_approval: acc === 'write' }
      })
      const rec: ConnectedMcpRecord = {
        id: `mcp-${Date.now().toString(36)}`,
        name: cleanName,
        transport: 'http',
        url: urlCheck.url,
        auth_mode: mcpAuthMode,
        workspace: wsSlug,
        agent_envelope: mcpEnvelope,
        confinement: { runner: 'awrun', firewall: 'awwall', confined: false },
        tools: classified,
        read_tools_count: classified.filter((t) => t.access === 'read').length,
        write_tools_count: classified.filter((t) => t.access === 'write').length,
        status: 'staged',
        created_at: new Date().toISOString(),
      }
      setStatus((prev) => ({ ...prev, connected_mcps: [rec, ...prev.connected_mcps] }))
      setMcpName('')
      setMcpUrl('')
      setMcpSampleTools([])
      setBanner({
        kind: 'info',
        text: `Validated "${cleanName}" (${rec.read_tools_count} read-auto · ${rec.write_tools_count} write-gated) — connect awnix0 or run adk connect to persist.`,
      })
    } finally {
      setBusy(null)
    }
  }

  const parsedLocalJson = useMemo(() => {
    if (!localJsonInput.trim()) return null
    return parseMcpJsonSnippet(localJsonInput)
  }, [localJsonInput])

  const handleRegisterLocalMcpJson = async () => {
    const parsed = parseMcpJsonSnippet(localJsonInput)
    if (!parsed.ok) {
      setBanner({ kind: 'err', text: parsed.error || 'Invalid mcp.json snippet.' })
      return
    }
    setBusy('register:local')
    try {
      if (isPlatformBridgeAvailable()) {
        const res = await registerByoMcp({
          transport: 'stdio',
          mcp_json: localJsonInput,
          workspace: wsSlug,
          agent_envelope: 'demiurge',
        })
        if (res.ok) {
          setBanner({
            kind: 'ok',
            text: `Registered ${res.data?.added_count ?? parsed.servers.length} local MCP server(s) under awrun + awwall confinement.`,
          })
          setLocalJsonInput('')
          await refreshStatus(wsSlug)
          return
        }
        setBanner({ kind: 'err', text: res.error || 'Failed to register local mcp.json.' })
        return
      }

      const added: ConnectedMcpRecord[] = parsed.servers.map((srv, idx) => ({
        id: `local-${Date.now().toString(36)}-${idx}`,
        name: srv.name,
        transport: srv.transport,
        url: srv.url,
        command: srv.command,
        args: srv.args,
        env_keys: srv.env_keys,
        auth_mode: 'none',
        workspace: wsSlug,
        agent_envelope: 'demiurge',
        confinement: srv.confinement,
        read_tools_count: 2,
        write_tools_count: 1,
        status: 'staged',
        created_at: new Date().toISOString(),
      }))
      setStatus((prev) => ({ ...prev, connected_mcps: [...added, ...prev.connected_mcps] }))
      setLocalJsonInput('')
      setBanner({
        kind: 'info',
        text: `Validated ${added.length} local MCP server(s) (env values stripped, awrun + awwall confined) — pair via a30.link or awnix0 to run.`,
      })
    } finally {
      setBusy(null)
    }
  }

  const handleRegisterExternalAgent = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = agentName.trim()
    if (!cleanName) {
      setBanner({ kind: 'err', text: 'Enter an agent name.' })
      return
    }
    let validatedCardUrl: string | null = null
    if (agentProtocol === 'a2a') {
      const check = validateRemoteHttpsUrl(agentCardUrl)
      if (!check.ok || !check.url) {
        setBanner({ kind: 'err', text: check.error || 'Valid HTTPS /.well-known/agent.json URL required for A2A.' })
        return
      }
      validatedCardUrl = check.url
    } else if (!agentCommand.trim()) {
      setBanner({ kind: 'err', text: 'Enter a local ACP command or binary name.' })
      return
    }

    const nsList = agentNamespaces
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const clampedHops = Math.min(MCP_MAX_READ_HOPS, Math.max(1, Number(agentMaxHops || 4)))

    setBusy('register:agent')
    try {
      if (isPlatformBridgeAvailable()) {
        const res = await registerExternalAgent({
          name: cleanName,
          protocol: agentProtocol,
          agent_card_url: validatedCardUrl || undefined,
          command: agentProtocol === 'acp' ? agentCommand.trim() : undefined,
          allowed_namespaces: nsList.length > 0 ? nsList : ['search.*'],
          max_read_hops: clampedHops,
        })
        if (res.ok) {
          setBanner({ kind: 'ok', text: `Registered ${agentProtocol.toUpperCase()} agent "${cleanName}" (<= ${clampedHops} read hops, write-gated).` })
          setAgentName('')
          setAgentCardUrl('')
          setAgentCommand('')
          await refreshStatus(wsSlug)
          return
        }
        setBanner({ kind: 'err', text: res.error || 'External agent registration failed.' })
        return
      }

      const rec: ConnectedAgentRecord = {
        id: `ext-${Date.now().toString(36)}`,
        name: cleanName,
        protocol: agentProtocol,
        agent_card_url: validatedCardUrl,
        command: agentProtocol === 'acp' ? agentCommand.trim() : null,
        allowed_namespaces: nsList.length > 0 ? nsList : ['search.*'],
        max_read_hops: clampedHops,
        write_gated: true,
        status: 'staged',
        created_at: new Date().toISOString(),
      }
      setStatus((prev) => ({ ...prev, connected_agents: [rec, ...prev.connected_agents] }))
      setAgentName('')
      setAgentCardUrl('')
      setAgentCommand('')
      setBanner({
        kind: 'info',
        text: `Staged ${agentProtocol.toUpperCase()} agent "${cleanName}" with envelope [${rec.allowed_namespaces.join(', ')}] — connect awnix0 to persist.`,
      })
    } finally {
      setBusy(null)
    }
  }

  const handleRemove = async (kind: 'mcp' | 'agent', id: string) => {
    setBusy(`rm:${kind}:${id}`)
    try {
      if (isPlatformBridgeAvailable()) {
        const res = await removeConnectedResource(kind, id)
        if (res.ok) {
          setBanner({ kind: 'ok', text: `Removed ${kind} ${id}.` })
          await refreshStatus(wsSlug)
          return
        }
        setBanner({ kind: 'err', text: res.error || `Failed to remove ${id}.` })
        return
      }
      setStatus((prev) => ({
        ...prev,
        connected_mcps: kind === 'mcp' ? prev.connected_mcps.filter((m) => m.id !== id) : prev.connected_mcps,
        connected_agents: kind === 'agent' ? prev.connected_agents.filter((a) => a.id !== id) : prev.connected_agents,
      }))
      setBanner({ kind: 'info', text: `Removed ${id} from session list.` })
    } finally {
      setBusy(null)
    }
  }

  const connectedHarnessesCount = status.harnesses.filter((h) => h.connected).length
  const installedHarnessesCount = status.harnesses.filter((h) => h.installed).length

  return (
    <div
      data-connect-workspace-window="true"
      className="relative flex h-full min-h-0 flex-col overflow-hidden text-[var(--dg-fg,#f1f5f9)]"
      style={{ backgroundColor: deepBg }}
    >
      {/* ── Flat Architectural Header ── */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex items-center gap-2">
            <Plug className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} style={{ color: activeAccent }} />
            <h2 className="truncate text-[15px] font-medium tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
              Connect to Workspace
            </h2>
          </div>
          <label className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--dg-muted,#64748b)]">
            <span>w/</span>
            <input
              aria-label="Workspace slug"
              value={wsSlug}
              onChange={(e) => setWsSlug(sanitizeWorkspaceSlug(e.target.value))}
              className="w-24 rounded border border-white/[0.08] bg-black/30 px-1.5 py-0.5 text-[11px] text-[var(--dg-fg,#f1f5f9)] outline-none focus:border-white/25"
            />
          </label>
          <span
            data-connect-bridge-status="true"
            className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-[var(--dg-muted,#64748b)]"
          >
            <StatusDot online={liveBridge} warn={!liveBridge} />
            <span>{liveBridge ? 'live · awnix0' : 'web · copy & pair'}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
          <button
            type="button"
            data-connect-copy-mcp-url="true"
            onClick={() => void copyText('mcp-url', status.mcp_url, 'workspace MCP URL')}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)]"
            title="Copy scoped Streamable-HTTP MCP URL"
          >
            <span className="max-w-[260px] truncate">{status.mcp_url}</span>
            {copiedKey === 'mcp-url' ? (
              <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} style={{ color: activeAccent }} />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            )}
          </button>
          {onOpenMcpStudio && (
            <button
              type="button"
              onClick={onOpenMcpStudio}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)]"
            >
              <Wrench className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>MCP Studio</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshStatus(wsSlug)}
            className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)]"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} /> : <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />}
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* ── Compact Hairline Telemetry Strip ── */}
      <div className="grid shrink-0 grid-cols-2 border-b border-white/[0.06] bg-white/[0.015] font-mono text-[11px] tabular-nums sm:grid-cols-4 sm:divide-x sm:divide-white/[0.06]">
        <div className="flex items-baseline justify-between px-4 py-2 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Aither Stack</span>
          <span className="text-[11.5px] text-[var(--dg-fg,#f1f5f9)]">
            {stack.connected_count}/{stack.total} wired · {stack.healthy_count} live
          </span>
        </div>
        <div className="flex items-baseline justify-between px-4 py-2 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Coding Harnesses</span>
          <span className="text-[11.5px] text-[var(--dg-fg,#f1f5f9)]">
            {connectedHarnessesCount} wired · {installedHarnessesCount} detected
          </span>
        </div>
        <div className="flex items-baseline justify-between px-4 py-2 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">BYO MCPs</span>
          <span className="text-[11.5px] text-[var(--dg-fg,#f1f5f9)]">
            {status.connected_mcps.length} connected · --routed ({MCP_META_TOOLS.length})
          </span>
        </div>
        <div className="flex items-baseline justify-between px-4 py-2 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">External Agents</span>
          <span className="text-[11.5px] text-[var(--dg-fg,#f1f5f9)]">{status.connected_agents.length} A2A / ACP</span>
        </div>
      </div>

      {/* ── Feedback Line ── */}
      {banner && (
        <div
          data-connect-banner="true"
          className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.07] bg-white/[0.02] px-5 py-1.5 font-mono text-[10.5px]"
          style={{
            color:
              banner.kind === 'err'
                ? 'var(--dg-urgent, #fda4af)'
                : banner.kind === 'ok'
                  ? activeAccent
                  : 'var(--dg-fg-dim, #94a3b8)',
          }}
        >
          <span className="truncate">{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} aria-label="Dismiss" className="text-[var(--dg-muted,#64748b)] hover:text-[var(--dg-fg,#f1f5f9)]">
            <X className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>
      )}

      {/* ── 5 Underline Segmented Tabs ── */}
      <div className="flex shrink-0 items-center gap-5 overflow-x-auto border-b border-white/[0.07] px-5">
        {(
          [
            { id: 'aither_stack' as ConnectWorkspaceTab, label: 'Aither Stack', count: `${stack.connected_count}/${stack.total}`, icon: Layers },
            { id: 'harnesses' as ConnectWorkspaceTab, label: 'Coding Agents', count: status.harnesses.length, icon: Code2 },
            { id: 'remote_mcp' as ConnectWorkspaceTab, label: 'Remote MCPs', count: status.connected_mcps.filter((m) => m.transport === 'http').length, icon: Globe },
            { id: 'local_mcp' as ConnectWorkspaceTab, label: 'Local PC & mcp.json', count: status.connected_mcps.filter((m) => m.transport === 'stdio').length, icon: Laptop },
            { id: 'external_agents' as ConnectWorkspaceTab, label: 'External Agents (A2A / ACP)', count: status.connected_agents.length, icon: Bot },
          ] as const
        ).map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              data-connect-tab={item.id}
              onClick={() => selectTab(item.id)}
              className={`-mb-px inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 py-2.5 text-[12.5px] font-medium transition-colors ${
                active
                  ? 'text-[var(--dg-fg,#f1f5f9)]'
                  : 'border-transparent text-[var(--dg-muted,#64748b)] hover:text-[var(--dg-fg-dim,#94a3b8)]'
              }`}
              style={active ? { borderBottomColor: activeAccent } : undefined}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} style={active ? { color: activeAccent } : undefined} />
              <span>{item.label}</span>
              <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#64748b)]">{item.count}</span>
            </button>
          )
        })}
      </div>

      {/* ── Tab Viewport ── */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {/* ════════════════════════════════════════════════════════════════
            TAB 1 · AITHER STACK (awdk · awsh · awnode · awdaemons)
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'aither_stack' && (
          <div className="space-y-4" data-connect-panel="aither_stack">
            {/* Single-CTA Stack Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <button
                  type="button"
                  data-connect-stack-all="true"
                  disabled={busy === 'stack:all:connect'}
                  onClick={() => void handleStackAction('all', 'connect')}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 font-medium text-[#07080b] transition hover:brightness-110 disabled:opacity-45"
                  style={{ backgroundColor: activeAccent }}
                >
                  <Layers className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                  <span>{liveBridge ? 'Connect Full Stack' : 'Copy Full Stack Command'}</span>
                </button>
                <button
                  type="button"
                  data-connect-stack-copy-cmd="true"
                  onClick={() =>
                    void copyText(
                      'stack-cmd-all',
                      stack.stack_command || `adk connect w/${wsSlug} --stack`,
                      '--stack command',
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)]"
                >
                  {copiedKey === 'stack-cmd-all' ? (
                    <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} style={{ color: activeAccent }} />
                  ) : (
                    <Copy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                  )}
                  <span>Copy --stack Cmd</span>
                </button>
                <button
                  type="button"
                  data-connect-stack-copy-install="true"
                  onClick={() =>
                    void copyText(
                      'stack-install',
                      stack.install_command || AITHER_STACK_INSTALL_COMMAND,
                      'Aither Stack install one-liner',
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)]"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                  <span>Copy Install</span>
                </button>
                <button
                  type="button"
                  data-connect-stack-reprobe="true"
                  disabled={busy === 'stack:all:probe' || loading}
                  onClick={() => void handleStackAction('all', 'probe')}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.08] bg-white/[0.02] px-2.5 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)] disabled:opacity-45"
                >
                  {busy === 'stack:all:probe' || loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" strokeWidth={1.6} />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                  )}
                  <span>Re-Probe</span>
                </button>
              </div>
              <span className="font-mono text-[10.5px] text-[var(--dg-muted,#64748b)]">
                {stack.store_path || '~/.aither/stack_bindings.json'} · 0600 · zero raw secrets
              </span>
            </div>

            {/* 4 Canonical Aither Stack Components */}
            <section
              className="overflow-hidden rounded-lg border border-white/[0.07]"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3.5 py-2.5">
                <h3 className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                  Native Aither Stack Components
                </h3>
                <span className="font-mono text-[10.5px] text-[var(--dg-muted,#64748b)]">
                  {stack.stack_command}
                </span>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {stack.components.map((comp: AitherStackComponentInfo) => {
                  const isConnected = comp.connected || comp.status === 'connected'
                  const isLive = comp.healthy || comp.status === 'live' || isConnected
                  const portText = comp.port ? (String(comp.port).startsWith(':') ? String(comp.port) : `:${comp.port}`) : null
                  return (
                    <div
                      key={comp.id}
                      data-connect-stack-component={comp.id}
                      className="px-3.5 py-3 transition-colors hover:bg-white/[0.02]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <StackComponentIcon id={comp.id} />
                            <span className="font-mono text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                              {comp.name}
                            </span>
                            {portText && (
                              <span className="rounded border border-white/[0.08] bg-black/30 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">
                                {portText}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--dg-muted,#64748b)]">
                              <StatusDot online={isLive} warn={comp.status === 'detected'} />
                              <span>{comp.status}</span>
                            </span>
                          </div>
                          <div className="mt-1 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                            {comp.role}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[10.5px] text-[var(--dg-muted,#64748b)]">
                            {comp.detail} · <span className="text-[var(--dg-fg-dim,#94a3b8)]">{comp.command}</span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 font-mono text-[10.5px]">
                          {liveBridge && (
                            <>
                              <button
                                type="button"
                                data-connect-stack-btn={comp.id}
                                disabled={busy === `stack:${comp.id}:connect`}
                                onClick={() => void handleStackAction(comp.id, 'connect')}
                                className="rounded px-2 py-1 text-[var(--dg-accent,#38bdf8)] hover:bg-white/[0.06] disabled:opacity-45"
                              >
                                {isConnected ? 'Re-Sync' : 'Connect'}
                              </button>
                              {isConnected && (
                                <button
                                  type="button"
                                  disabled={busy === `stack:${comp.id}:disconnect`}
                                  onClick={() => void handleStackAction(comp.id, 'disconnect')}
                                  className="rounded px-2 py-1 text-[var(--dg-muted,#64748b)] hover:bg-white/[0.05] hover:text-[var(--dg-urgent,#fda4af)] disabled:opacity-45"
                                >
                                  Unbind
                                </button>
                              )}
                            </>
                          )}
                          <button
                            type="button"
                            data-copy-stack-cmd={comp.id}
                            onClick={() => void copyText(`stack-cmd:${comp.id}`, comp.command, `${comp.name} connect command`)}
                            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/[0.05] hover:text-[var(--dg-fg,#f1f5f9)]"
                          >
                            {copiedKey === `stack-cmd:${comp.id}` ? (
                              <Check className="h-3 w-3 shrink-0" strokeWidth={1.6} style={{ color: activeAccent }} />
                            ) : (
                              <Copy className="h-3 w-3 shrink-0" strokeWidth={1.6} />
                            )}
                            <span>Copy Cmd</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            {/* Compact Sovereign Daemons Health Strip */}
            <section
              data-connect-daemons-strip="true"
              className="overflow-hidden rounded-lg border border-white/[0.07]"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2">
                <h3 className="text-[12px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                  Sovereign Fleet Daemons
                </h3>
                <span className="font-mono text-[10px] tabular-nums text-[var(--dg-muted,#64748b)]">
                  {stack.daemons.filter((d) => d.healthy).length}/{stack.daemons.length} live
                </span>
              </div>
              <div className="grid grid-cols-2 gap-px bg-white/[0.05] sm:grid-cols-3">
                {stack.daemons.map((d) => (
                  <div
                    key={d.id}
                    data-connect-daemon={d.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 font-mono text-[10.5px]"
                    style={{ backgroundColor: deepBg }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <StatusDot online={d.healthy} />
                        <span className="truncate text-[var(--dg-fg,#f1f5f9)]">{d.name}</span>
                      </div>
                      <div className="truncate pl-3 text-[9.5px] text-[var(--dg-muted,#64748b)]">
                        {d.role}
                      </div>
                    </div>
                    <span className="shrink-0 tabular-nums text-[10px] text-[var(--dg-muted,#64748b)]">
                      :{d.port}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Cloud / Remote Workstation Quick-Start Footer */}
            {!liveBridge && (
              <section
                data-connect-stack-web-fallback="true"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.07] px-3.5 py-2.5 font-mono text-[10.5px]"
                style={{ backgroundColor: surfaceBg }}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[var(--dg-fg-dim,#94a3b8)]">
                    Install &amp; bind your workstation to <span className="text-[var(--dg-fg,#f1f5f9)]">w/{wsSlug}</span>:
                  </div>
                  <div className="truncate text-[var(--dg-muted,#64748b)]">
                    {stack.install_command || AITHER_STACK_INSTALL_COMMAND} &amp;&amp; {stack.stack_command}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      'stack-bootstrap',
                      `${stack.install_command || AITHER_STACK_INSTALL_COMMAND} && ${stack.stack_command}`,
                      'bootstrap + --stack command',
                    )
                  }
                  className="shrink-0 whitespace-nowrap rounded border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-[var(--dg-accent,#38bdf8)] hover:bg-white/[0.07]"
                >
                  Copy One-Liner
                </button>
              </section>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 2 · CODING AGENTS
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'harnesses' && (
          <div className="space-y-5" data-connect-panel="harnesses">
            {/* Single-CTA Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <button
                  type="button"
                  data-connect-autowire-all="true"
                  disabled={busy === 'wire:all'}
                  onClick={() => void handleAutoWire('all', false)}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium text-[#07080b] transition hover:brightness-110 disabled:opacity-45"
                  style={{ backgroundColor: activeAccent }}
                >
                  <Plug className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>{liveBridge ? 'Auto-Wire All Detected' : 'Copy Universal Command'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      'mcp-json',
                      JSON.stringify(status.mcp_json_snippet, null, 2),
                      '.mcp.json snippet',
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)]"
                >
                  <FileJson className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>Copy .mcp.json</span>
                </button>
                {onOpenTerminal && (
                  <button
                    type="button"
                    onClick={onOpenTerminal}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)]"
                  >
                    <Terminal className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>Open Terminal</span>
                  </button>
                )}
              </div>
              <span className="font-mono text-[10.5px] text-[var(--dg-muted,#64748b)]">
                OAuth 2.1 · zero raw tokens written to disk
              </span>
            </div>

            {/* 6 Coding Harnesses Hairline Table */}
            <section
              className="overflow-hidden rounded-lg border border-white/[0.07]"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2.5">
                <h3 className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                  Supported Coding Harnesses
                </h3>
                <span className="font-mono text-[10.5px] text-[var(--dg-muted,#64748b)]">
                  {status.commands.all}
                </span>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {status.harnesses.map((h: ConnectHarnessInfo) => {
                  const isOpen = expandedSnippet === h.id
                  return (
                    <div key={h.id} data-connect-harness={h.id} className="px-3.5 py-2.5 transition-colors hover:bg-white/[0.02]">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <Code2 className="h-3.5 w-3.5 shrink-0 text-[var(--dg-muted,#64748b)]" strokeWidth={1.6} />
                            <span className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">{h.name}</span>
                            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[var(--dg-muted,#64748b)]">
                              <StatusDot online={h.connected} warn={h.installed && !h.connected} />
                              <span>{h.connected ? 'connected' : h.installed ? 'installed' : 'available'}</span>
                            </span>
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[10.5px] text-[var(--dg-muted,#64748b)]">
                            {normalizeAntigravityPath(h)} · <span className="text-[var(--dg-fg-dim,#94a3b8)]">{h.command}</span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 font-mono text-[10.5px]">
                          {liveBridge && (
                            <>
                              <button
                                type="button"
                                disabled={busy === `wire:${h.id}`}
                                onClick={() => void handleAutoWire(h.id, false)}
                                className="rounded px-2 py-1 text-[var(--dg-accent,#38bdf8)] hover:bg-white/[0.06]"
                              >
                                Auto-Wire
                              </button>
                              <button
                                type="button"
                                disabled={busy === `wire:${h.id}`}
                                onClick={() => void handleAutoWire(h.id, true)}
                                className="rounded px-2 py-1 text-[var(--dg-muted,#64748b)] hover:bg-white/[0.05] hover:text-[var(--dg-fg,#f1f5f9)]"
                              >
                                Diff
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            data-copy-harness-cmd={h.id}
                            onClick={() => void copyText(`cmd:${h.id}`, h.command, `${h.name} command`)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/[0.05] hover:text-[var(--dg-fg,#f1f5f9)]"
                          >
                            {copiedKey === `cmd:${h.id}` ? (
                              <Check className="h-3 w-3" strokeWidth={1.6} style={{ color: activeAccent }} />
                            ) : (
                              <Copy className="h-3 w-3" strokeWidth={1.6} />
                            )}
                            <span>Copy Cmd</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedSnippet(isOpen ? null : h.id)}
                            className="rounded px-2 py-1 text-[var(--dg-muted,#64748b)] hover:bg-white/[0.05] hover:text-[var(--dg-fg,#f1f5f9)]"
                          >
                            {isOpen ? 'Hide Config' : 'Config'}
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="mt-2.5 rounded-md border border-white/[0.07] bg-black/35 p-2.5">
                          <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-[var(--dg-muted,#64748b)]">
                            <span>{normalizeAntigravityPath(h)}</span>
                            <button
                              type="button"
                              onClick={() => void copyText(`snip:${h.id}`, h.snippet, `${h.name} config`)}
                              className="text-[var(--dg-accent,#38bdf8)] hover:underline"
                            >
                              Copy Snippet
                            </button>
                          </div>
                          <pre className="overflow-x-auto font-mono text-[10.5px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                            {h.snippet}
                          </pre>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>

            {dryRunPreview && (
              <section
                className="overflow-hidden rounded-lg border border-white/[0.07]"
                style={{ backgroundColor: surfaceBg }}
              >
                <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2">
                  <span className="font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)]">Dry-Run Config Diff</span>
                  <button
                    type="button"
                    onClick={() => setDryRunPreview(null)}
                    className="text-[var(--dg-muted,#64748b)] hover:text-[var(--dg-fg,#f1f5f9)]"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>
                </div>
                <pre className="max-h-48 overflow-auto p-3 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                  {dryRunPreview}
                </pre>
              </section>
            )}

            {/* Live Two-Way Connected Sessions */}
            <section
              data-connect-sessions-table="true"
              className="overflow-hidden rounded-lg border border-white/[0.07]"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2.5">
                <h3 className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                  Connected Coding Sessions
                </h3>
                <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#64748b)]">
                  {status.sessions.length} sessions
                </span>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {status.sessions.length === 0 ? (
                  <div className="px-3.5 py-4 font-mono text-[11px] text-[var(--dg-muted,#64748b)]">
                    No active harness sessions detected yet. Run {status.commands.all} to pair.
                  </div>
                ) : (
                  status.sessions.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10.5px] uppercase" style={{ color: activeAccent }}>
                            {s.harness_label || s.harness}
                          </span>
                          <span className="truncate text-[12.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                            {s.title || s.id}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--dg-muted,#64748b)]">
                          {s.cwd || '~/dev'} · {s.source || 'awsh_unified'}
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-[var(--dg-muted,#64748b)]">
                        <StatusDot online={s.live} />
                        <span>{s.live ? 'live' : s.status || 'ready'}</span>
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 2 · REMOTE MCPS (Streamable-HTTP)
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'remote_mcp' && (
          <div className="space-y-5" data-connect-panel="remote_mcp">
            {/* Quick-Fill Presets Strip */}
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Presets:</span>
              {REMOTE_MCP_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-mcp-preset={preset.id}
                  onClick={() => applyRemotePreset(preset)}
                  className="rounded-md border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)]"
                >
                  {preset.name}
                </button>
              ))}
            </div>

            {/* Register Remote Streamable-HTTP MCP Form */}
            <form
              onSubmit={(e) => void handleRegisterRemoteMcp(e)}
              className="rounded-lg border border-white/[0.07] p-4 space-y-3"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                  Connect Remote Streamable-HTTP MCP Server
                </h3>
                <span className="font-mono text-[10px] text-[var(--dg-muted,#64748b)]">
                  HTTPS only · SSRF-guarded · indexed into 2-hop routed search
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 font-mono text-[10.5px]">
                  <span className="uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Connector Name</span>
                  <input
                    value={mcpName}
                    onChange={(e) => setMcpName(e.target.value)}
                    placeholder="Linear, Notion, Stripe…"
                    className="w-full rounded-md border border-white/[0.08] bg-black/30 px-2.5 py-1.5 text-[11.5px] text-[var(--dg-fg,#f1f5f9)] outline-none focus:border-white/25"
                  />
                </label>
                <label className="space-y-1 font-mono text-[10.5px]">
                  <span className="uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Streamable-HTTP URL</span>
                  <input
                    value={mcpUrl}
                    onChange={(e) => setMcpUrl(e.target.value)}
                    placeholder="https://mcp.linear.app/mcp"
                    className="w-full rounded-md border border-white/[0.08] bg-black/30 px-2.5 py-1.5 text-[11.5px] text-[var(--dg-fg,#f1f5f9)] outline-none focus:border-white/25"
                  />
                </label>
                <label className="space-y-1 font-mono text-[10.5px]">
                  <span className="uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Auth Mode</span>
                  <select
                    value={mcpAuthMode}
                    onChange={(e) => setMcpAuthMode(e.target.value as 'oauth2_pkce' | 'aither_secrets' | 'none')}
                    className="w-full rounded-md border border-white/[0.08] bg-black/35 px-2.5 py-1.5 text-[11.5px] text-[var(--dg-fg,#f1f5f9)]"
                  >
                    <option value="oauth2_pkce">OAuth 2.1 PKCE (Recommended)</option>
                    <option value="aither_secrets">AitherSecrets Vault Reference</option>
                    <option value="none">Public / Read-Only Endpoint</option>
                  </select>
                </label>
                <label className="space-y-1 font-mono text-[10.5px]">
                  <span className="uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Agent Capability Envelope</span>
                  <select
                    value={mcpEnvelope}
                    onChange={(e) => setMcpEnvelope(e.target.value)}
                    className="w-full rounded-md border border-white/[0.08] bg-black/35 px-2.5 py-1.5 text-[11.5px] text-[var(--dg-fg,#f1f5f9)]"
                  >
                    {Object.keys(AGENT_CAPABILITY_ENVELOPES).map((ag) => (
                      <option key={ag} value={ag}>@{ag}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-[10px] text-[var(--dg-muted,#64748b)]">
                  Read tools auto-run (≤4 hops) · Mutating tools stage Decision Cards
                </span>
                <button
                  type="submit"
                  data-connect-submit-remote="true"
                  disabled={busy === 'register:remote'}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium text-[#07080b] transition hover:brightness-110 disabled:opacity-45"
                  style={{ backgroundColor: activeAccent }}
                >
                  <Globe className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>Connect Remote MCP</span>
                </button>
              </div>
            </form>

            {/* Connected MCPs Hairline Table */}
            <section
              data-connected-mcp-table="true"
              className="overflow-hidden rounded-lg border border-white/[0.07]"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2.5">
                <h3 className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                  Registered Workspace MCPs
                </h3>
                <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#64748b)]">
                  {status.connected_mcps.length} total
                </span>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {status.connected_mcps.length === 0 ? (
                  <div className="px-3.5 py-4 font-mono text-[11px] text-[var(--dg-muted,#64748b)]">
                    No BYO MCP servers registered yet. Pick a preset or paste a Streamable-HTTP URL above.
                  </div>
                ) : (
                  status.connected_mcps.map((m) => (
                    <div key={m.id} data-connected-mcp-row={m.id} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">{m.name}</span>
                          <span className="font-mono text-[10px] uppercase text-[var(--dg-muted,#64748b)]">
                            {m.transport} · @{m.agent_envelope || 'aither'}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--dg-muted,#64748b)]">
                          {m.url || `${m.command || 'stdio'} ${(m.args || []).join(' ')}`}
                          {m.confinement?.confined ? ' · awrun + awwall' : ''}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3 font-mono text-[10.5px] tabular-nums">
                        <span className="text-[var(--dg-fg-dim,#94a3b8)]">
                          {m.read_tools_count ?? 0} read · {m.write_tools_count ?? 0} gated
                        </span>
                        <button
                          type="button"
                          disabled={busy === `rm:mcp:${m.id}`}
                          onClick={() => void handleRemove('mcp', m.id)}
                          aria-label={`Remove ${m.name}`}
                          className="inline-flex items-center gap-1 text-[var(--dg-muted,#64748b)] hover:text-[var(--dg-urgent,#fda4af)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 3 · LOCAL PC & mcp.json + a30.link DEVICE PAIRING
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'local_mcp' && (
          <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]" data-connect-panel="local_mcp">
            <section
              className="rounded-lg border border-white/[0.07] p-4 space-y-3"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                    Paste Local mcp.json (stdio Servers)
                  </h3>
                  <p className="mt-0.5 font-mono text-[10px] text-[var(--dg-muted,#64748b)]">
                    npx / uvx stdio servers run confined under awrun + awwall · raw env values are never stored or echoed
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLocalJsonInput(SAMPLE_LOCAL_MCP_JSON)}
                  className="shrink-0 font-mono text-[10.5px] text-[var(--dg-accent,#38bdf8)] hover:underline"
                >
                  Load Example
                </button>
              </div>

              <textarea
                rows={8}
                data-connect-mcp-json-input="true"
                value={localJsonInput}
                onChange={(e) => setLocalJsonInput(e.target.value)}
                placeholder={'{\n  "mcpServers": {\n    "filesystem": { "command": "npx", "args": ["-y", "@modelcontextprotocol/server-filesystem", "~/workspace"] }\n  }\n}'}
                className="w-full rounded-md border border-white/[0.08] bg-black/35 p-3 font-mono text-[11px] leading-relaxed text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#64748b)] outline-none focus:border-white/25"
              />

              {parsedLocalJson && (
                <div className="rounded-md border border-white/[0.07] bg-black/25 p-2.5 font-mono text-[10.5px]">
                  {!parsedLocalJson.ok ? (
                    <span style={{ color: 'var(--dg-urgent, #fda4af)' }}>{parsedLocalJson.error}</span>
                  ) : (
                    <div className="divide-y divide-white/[0.06]">
                      {parsedLocalJson.servers.map((srv) => (
                        <div key={srv.name} className="flex flex-wrap items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0">
                          <div className="min-w-0">
                            <span className="font-medium text-[var(--dg-fg,#f1f5f9)]">{srv.name}</span>
                            <span className="ml-2 text-[var(--dg-muted,#64748b)]">
                              {srv.transport === 'http' ? srv.url : `${srv.command} ${srv.args.join(' ')}`}
                            </span>
                          </div>
                          <span className="text-[10px] text-[var(--dg-fg-dim,#94a3b8)]">
                            {srv.confinement.confined ? 'awrun · awwall' : 'https'}
                            {srv.env_keys.length > 0 ? ` · env keys: ${srv.env_keys.join(', ')}` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end">
                <button
                  type="button"
                  data-connect-submit-local-json="true"
                  disabled={!parsedLocalJson?.ok || busy === 'register:local'}
                  onClick={() => void handleRegisterLocalMcpJson()}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium text-[#07080b] transition hover:brightness-110 disabled:opacity-40"
                  style={{ backgroundColor: activeAccent }}
                >
                  <FileJson className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>Register Local MCPs</span>
                </button>
              </div>
            </section>

            {/* a30.link RFC 8628 Device-Code Pairing Card */}
            <section
              data-connect-device-pair="true"
              className="flex flex-col justify-between rounded-lg border border-white/[0.07] p-4"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Link2 className="h-3.5 w-3.5" strokeWidth={1.6} style={{ color: activeAccent }} />
                  <h3 className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                    a30.link Device Pairing (RFC 8628)
                  </h3>
                </div>
                <p className="text-[12px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                  Pair any local workstation (`awnode` + `awdk`) to workspace `w/{wsSlug}` with zero open inbound ports. Local stdio MCP servers execute exclusively on your hardware under `awrun` and `awwall`.
                </p>

                <div className="space-y-2 border-t border-white/[0.06] pt-3 font-mono text-[10.5px]">
                  <div>
                    <div className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">
                      1 · Device Pair URL
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 rounded-md border border-white/[0.08] bg-black/35 px-2.5 py-1.5">
                      <span className="truncate text-[var(--dg-fg,#f1f5f9)]">{status.device_pair_url}</span>
                      <button
                        type="button"
                        onClick={() => void copyText('pair-url', status.device_pair_url, 'a30.link pair URL')}
                        className="shrink-0 text-[var(--dg-accent,#38bdf8)] hover:underline"
                      >
                        Copy
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">
                      2 · Terminal One-Liner
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 rounded-md border border-white/[0.08] bg-black/35 px-2.5 py-1.5">
                      <span className="truncate text-[var(--dg-fg,#f1f5f9)]">{status.device_pair_command}</span>
                      <button
                        type="button"
                        onClick={() => void copyText('pair-cmd', status.device_pair_command, 'adk login command')}
                        className="shrink-0 text-[var(--dg-accent,#38bdf8)] hover:underline"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-3 font-mono text-[10px] text-[var(--dg-muted,#64748b)]">
                <Shield className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                <span>Scoped bearer token · Ed25519 awseal receipts · 0600 local store</span>
              </div>
            </section>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 4 · EXTERNAL AGENTS (A2A / ACP)
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'external_agents' && (
          <div className="space-y-5" data-connect-panel="external_agents">
            <form
              onSubmit={(e) => void handleRegisterExternalAgent(e)}
              className="rounded-lg border border-white/[0.07] p-4 space-y-3"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                  Register External A2A or ACP Agent
                </h3>
                <span className="font-mono text-[10px] text-[var(--dg-muted,#64748b)]">
                  Tight capability envelope · ≤4 read hops · write-gated Decision Cards
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 font-mono text-[10.5px]">
                  <span className="uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Agent Name</span>
                  <input
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    placeholder="partner-qa-agent"
                    className="w-full rounded-md border border-white/[0.08] bg-black/30 px-2.5 py-1.5 text-[11.5px] text-[var(--dg-fg,#f1f5f9)] outline-none focus:border-white/25"
                  />
                </label>
                <label className="space-y-1 font-mono text-[10.5px]">
                  <span className="uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Protocol</span>
                  <select
                    value={agentProtocol}
                    onChange={(e) => setAgentProtocol(e.target.value as 'a2a' | 'acp')}
                    className="w-full rounded-md border border-white/[0.08] bg-black/35 px-2.5 py-1.5 text-[11.5px] text-[var(--dg-fg,#f1f5f9)]"
                  >
                    <option value="a2a">A2A/1.0 (/.well-known/agent.json)</option>
                    <option value="acp">ACP Local Agent Binary</option>
                  </select>
                </label>

                {agentProtocol === 'a2a' ? (
                  <label className="space-y-1 font-mono text-[10.5px] sm:col-span-2">
                    <span className="uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Agent Card URL (HTTPS)</span>
                    <input
                      value={agentCardUrl}
                      onChange={(e) => setAgentCardUrl(e.target.value)}
                      placeholder="https://agent.example.com/.well-known/agent.json"
                      className="w-full rounded-md border border-white/[0.08] bg-black/30 px-2.5 py-1.5 text-[11.5px] text-[var(--dg-fg,#f1f5f9)] outline-none focus:border-white/25"
                    />
                  </label>
                ) : (
                  <label className="space-y-1 font-mono text-[10.5px] sm:col-span-2">
                    <span className="uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Local ACP Command</span>
                    <input
                      value={agentCommand}
                      onChange={(e) => setAgentCommand(e.target.value)}
                      placeholder="acp-agent --stdio"
                      className="w-full rounded-md border border-white/[0.08] bg-black/30 px-2.5 py-1.5 text-[11.5px] text-[var(--dg-fg,#f1f5f9)] outline-none focus:border-white/25"
                    />
                  </label>
                )}

                <label className="space-y-1 font-mono text-[10.5px]">
                  <span className="uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Allowed Namespaces</span>
                  <input
                    value={agentNamespaces}
                    onChange={(e) => setAgentNamespaces(e.target.value)}
                    placeholder="docs.*, search.*, gidora.*"
                    className="w-full rounded-md border border-white/[0.08] bg-black/30 px-2.5 py-1.5 text-[11.5px] text-[var(--dg-fg,#f1f5f9)] outline-none focus:border-white/25"
                  />
                </label>
                <label className="space-y-1 font-mono text-[10.5px]">
                  <span className="uppercase tracking-[0.08em] text-[var(--dg-muted,#64748b)]">Max Read-Auto Hops (1..4)</span>
                  <select
                    value={agentMaxHops}
                    onChange={(e) => setAgentMaxHops(Number(e.target.value))}
                    className="w-full rounded-md border border-white/[0.08] bg-black/35 px-2.5 py-1.5 text-[11.5px] text-[var(--dg-fg,#f1f5f9)]"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>≤ {n} read hops/turn (write-gated)</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex items-center justify-end pt-1">
                <button
                  type="submit"
                  data-connect-submit-agent="true"
                  disabled={busy === 'register:agent'}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium text-[#07080b] transition hover:brightness-110 disabled:opacity-45"
                  style={{ backgroundColor: activeAccent }}
                >
                  <Bot className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>Register External Agent</span>
                </button>
              </div>
            </form>

            {/* Connected External Agents Hairline Roster */}
            <section
              data-connected-agents-table="true"
              className="overflow-hidden rounded-lg border border-white/[0.07]"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2.5">
                <h3 className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                  Registered External Agents
                </h3>
                <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#64748b)]">
                  {status.connected_agents.length} total
                </span>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {status.connected_agents.length === 0 ? (
                  <div className="px-3.5 py-4 font-mono text-[11px] text-[var(--dg-muted,#64748b)]">
                    No external A2A/ACP agents registered yet.
                  </div>
                ) : (
                  status.connected_agents.map((ag) => (
                    <div key={ag.id} data-connected-agent-row={ag.id} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-medium text-[var(--dg-fg,#f1f5f9)]">{ag.name}</span>
                          <span className="font-mono text-[10px] uppercase" style={{ color: activeAccent }}>
                            {ag.protocol}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--dg-muted,#64748b)]">
                            ≤{ag.max_read_hops} hops · write-gated
                          </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--dg-muted,#64748b)]">
                          {ag.agent_card_url || ag.command} · [{ag.allowed_namespaces.join(', ')}]
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy === `rm:agent:${ag.id}`}
                        onClick={() => void handleRemove('agent', ag.id)}
                        aria-label={`Remove ${ag.name}`}
                        className="inline-flex shrink-0 items-center gap-1 font-mono text-[10.5px] text-[var(--dg-muted,#64748b)] hover:text-[var(--dg-urgent,#fda4af)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>Remove</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

export default ConnectWorkspaceWindow
