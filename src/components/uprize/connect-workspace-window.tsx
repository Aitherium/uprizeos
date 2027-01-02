'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UNIVERSAL + CONNECT WORKSPACE OS WINDOW

   Aitherium Obsidian DarkGlass floating OS window for connecting:
     Tab 1 · Aither Stack — Native awdk, awsh, awnode, and awdaemons fleet
             probe & 1-click stack binding + sovereign daemon health strip &
             collapsible connection details / install commands.
     Tab 2 · Coding Agents — Google Antigravity, Claude Code, Codex, Cursor,
             Windsurf, Hermes (1-click auto-wire locally or instant copyable
             command + collapsible .mcp.json / TOML / YAML snippets) + live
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

   Design Doctrine: Obsidian DarkGlass (--dg-*), 14px monochrome Lucide icons,
   hairline tables, underline tabs, semantic emerald/amber/rose/muted status
   pills, collapsible Details disclosures for raw ports & JSON/CLI config,
   zero private tailnet IP strings on default surface, zero emojis, zero
   teal/cyan, zero localhost probing on public static hosts.
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowUpCircle,
  Bot,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileJson,
  Globe,
  Laptop,
  Layers,
  Link2,
  Loader2,
  Lock,
  Package,
  Plug,
  RefreshCw,
  RotateCcw,
  Server,
  Shield,
  Terminal,
  Trash2,
  Unlock,
  Wrench,
  X,
} from 'lucide-react'
import {
  getTierCapabilities,
  useResolvedSovereignTier,
} from '@/lib/sovereign-trinity'
import {
  AITHERSHOP_BASE_URL,
  DEFAULT_SIGNIN_CMD,
  HOMEOS_ISO_RELEASE_URL,
  HOMEOS_ISO_VERSION,
  OPENAW_SIGNUP_URL,
  getOsEditionSpec,
} from '../../lib/os-editions'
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
  platformFetch,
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

export interface AwpackPackageEntry {
  name: string
  kind: string
  installedVersion: string
  latestVersion: string
  updateAvailable: boolean
  held: boolean
  rollbackAvailable: boolean
  verified: boolean
  summary: string
}

export interface AwcodeStatusSummary {
  installed: boolean
  version: string
  latestVersion: string
  updateAvailable: boolean
  binaryPath: string
}

export interface AwpackManagerSnapshot {
  live: boolean
  repoId: string
  signedPackageCount: number
  lastCheckedAt: string | null
  packages: AwpackPackageEntry[]
  updatesCount: number
  awcode: AwcodeStatusSummary
}

export interface ConnectWorkspaceWindowProps {
  workspace?: string
  accentHex?: string
  osTier?: string
  initialTab?: ConnectWorkspaceTab
  aitherStack?: ConnectStackResponse | null
  initialAwpackStatus?: Partial<AwpackManagerSnapshot> | null
  onTabChange?: (tab: ConnectWorkspaceTab) => void
  onOpenMcpStudio?: () => void
  onOpenTerminal?: () => void
  onOpenEditions?: (focusTier?: string) => void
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

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/70 focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--dg-bg-deep,#07080b)]'

type SemanticTone = 'good' | 'warn' | 'danger' | 'muted'

function StatusDot({ tone }: { tone: SemanticTone }) {
  const color =
    tone === 'good'
      ? 'var(--dg-good, #34d399)'
      : tone === 'warn'
        ? 'var(--dg-warn, #f5a642)'
        : tone === 'danger'
          ? 'var(--dg-urgent, #f87171)'
          : 'var(--dg-muted, #7b8ba1)'
  return (
    <span
      className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
      style={{
        backgroundColor: color,
        boxShadow: tone === 'good' ? '0 0 6px rgba(52, 211, 153, 0.55)' : undefined,
      }}
    />
  )
}

function StatusPill({
  tone,
  label,
  title,
  dataAttr,
}: {
  tone: SemanticTone
  label: string
  title?: string
  dataAttr?: Record<string, string>
}) {
  const toneCls =
    tone === 'good'
      ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300'
      : tone === 'warn'
        ? 'border-amber-400/25 bg-amber-500/10 text-amber-300'
        : tone === 'danger'
          ? 'border-rose-400/25 bg-rose-500/10 text-rose-300'
          : 'border-white/[0.09] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)]'
  return (
    <span
      title={title}
      {...dataAttr}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] leading-tight whitespace-nowrap ${toneCls}`}
    >
      <StatusDot tone={tone} />
      <span>{label}</span>
    </span>
  )
}

function StackComponentIcon({ id }: { id: AitherStackComponentId }) {
  const cls = 'h-3.5 w-3.5 shrink-0 text-[var(--dg-fg-dim,#94a3b8)]'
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

/**
 * Scrub private tailnet / LAN IP literals and raw :port suffixes from human-facing
 * summary lines so the default workspace canvas stays calm and free of owner IP leaks.
 */
function sanitizeHumanDetail(detail: string): string {
  if (!detail) return ''
  return detail
    .replace(/\bAitherMesh\s+100\.64\.\d+\.(?:\d+|x)\b/gi, 'Private AitherMesh')
    .replace(/\b100\.64\.\d+\.(?:\d+|x)\b/g, 'private mesh')
    .replace(/\b192\.168\.\d+\.(?:\d+|x)\b/g, 'local LAN')
    .replace(/\s*\(:\d+(?:\/:\d+)?\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

function describeStackStatus(comp: AitherStackComponentInfo): {
  tone: SemanticTone
  label: string
  hint: string
} {
  const isConnected = comp.connected || comp.status === 'connected'
  const isLive = comp.healthy || comp.status === 'live'
  if (isConnected) {
    return {
      tone: 'good',
      label: 'Connected',
      hint: `${comp.name} is live and bound to this workspace.`,
    }
  }
  if (isLive) {
    return {
      tone: 'good',
      label: 'Live',
      hint: `${comp.name} is responding locally and ready to bind.`,
    }
  }
  if (comp.status === 'detected') {
    return {
      tone: 'warn',
      label: 'Detected',
      hint: `${comp.name} was detected on this machine and can be connected.`,
    }
  }
  return {
    tone: 'muted',
    label: 'Ready to pair',
    hint: `Run the workspace command on your workstation to connect ${comp.name}.`,
  }
}

const STATIC_AWPACK_PACKAGES: readonly AwpackPackageEntry[] = [
  {
    name: 'awdk',
    kind: 'brick',
    installedVersion: '0.4.0',
    latestVersion: '0.4.0',
    updateAvailable: false,
    held: false,
    rollbackAvailable: false,
    verified: true,
    summary: 'Core Aither SDK, awpack CLI, and workspace connector runtime.',
  },
  {
    name: 'awcode',
    kind: 'app',
    installedVersion: '0.1.0',
    latestVersion: '0.1.0',
    updateAvailable: false,
    held: false,
    rollbackAvailable: false,
    verified: true,
    summary: 'Native Aitherium coding IDE with awsh terminal and signed updates.',
  },
  {
    name: 'awsh',
    kind: 'brick',
    installedVersion: '0.4.0',
    latestVersion: '0.4.0',
    updateAvailable: false,
    held: false,
    rollbackAvailable: false,
    verified: true,
    summary: 'Sovereign shell with local-first intent routing and receipts.',
  },
  {
    name: 'awnode',
    kind: 'service',
    installedVersion: '0.4.0',
    latestVersion: '0.4.0',
    updateAvailable: false,
    held: false,
    rollbackAvailable: false,
    verified: true,
    summary: 'Local node bridge, peer supervisor, and GPU posture daemon.',
  },
  {
    name: 'aitheros-ui',
    kind: 'ui',
    installedVersion: '1.0.0',
    latestVersion: '1.0.0',
    updateAvailable: false,
    held: false,
    rollbackAvailable: false,
    verified: true,
    summary: 'Signed AitherOS / UprizeOS desktop shell and Hearth experience.',
  },
  {
    name: 'awpatch.live-rules',
    kind: 'toolpack',
    installedVersion: '1.0.0',
    latestVersion: '1.0.0',
    updateAvailable: false,
    held: false,
    rollbackAvailable: false,
    verified: true,
    summary: 'Ed25519-signed policy and security patch ruleset.',
  },
]

export function getStaticAwpackSnapshot(
  override?: Partial<AwpackManagerSnapshot> | null,
): AwpackManagerSnapshot {
  const packages = override?.packages
    ? override.packages.map((p) => ({ ...p }))
    : STATIC_AWPACK_PACKAGES.map((p) => ({ ...p }))
  const updatesCount =
    typeof override?.updatesCount === 'number'
      ? override.updatesCount
      : packages.filter((p) => p.updateAvailable && !p.held).length
  const awcodePkg = packages.find((p) => p.name === 'awcode')
  const awcode: AwcodeStatusSummary = override?.awcode || {
    installed: false,
    version: awcodePkg?.installedVersion || '0.1.0',
    latestVersion: awcodePkg?.latestVersion || '0.1.0',
    updateAvailable: Boolean(awcodePkg?.updateAvailable),
    binaryPath: '~/.local/bin/awcode',
  }
  return {
    live: Boolean(override?.live),
    repoId: override?.repoId || 'aitherium-official',
    signedPackageCount: override?.signedPackageCount ?? 45,
    lastCheckedAt: override?.lastCheckedAt ?? null,
    packages,
    updatesCount,
    awcode,
  }
}

export function normalizeAwpackPayload(raw: unknown): AwpackManagerSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  const hasSnapshotFields =
    Array.isArray(obj.packages) ||
    Array.isArray(obj.stack) ||
    Array.isArray(obj.items) ||
    Array.isArray(obj.installed) ||
    Array.isArray(obj.updates) ||
    Array.isArray(obj.available_updates) ||
    (obj.awcode !== null && typeof obj.awcode === 'object')
  if (!hasSnapshotFields) return null
  const holdsRaw = obj.holds
  const heldSet = new Set<string>()
  if (Array.isArray(holdsRaw)) {
    for (const h of holdsRaw) if (typeof h === 'string') heldSet.add(h)
  } else if (holdsRaw && typeof holdsRaw === 'object') {
    for (const [k, v] of Object.entries(holdsRaw as Record<string, unknown>)) {
      if (v) heldSet.add(k)
    }
  }

  const updateMap = new Map<string, Record<string, unknown>>()
  const rawUpdates = Array.isArray(obj.updates)
    ? obj.updates
    : Array.isArray(obj.available_updates)
      ? obj.available_updates
      : []
  for (const item of rawUpdates) {
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>
      const name = String(rec.name || rec.package || rec.id || '').trim()
      if (name) updateMap.set(name, rec)
    }
  }

  const rawPkgs = Array.isArray(obj.packages)
    ? obj.packages
    : Array.isArray(obj.stack)
      ? obj.stack
      : Array.isArray(obj.items)
        ? obj.items
        : Array.isArray(obj.installed)
          ? obj.installed
          : []

  const byName = new Map<string, AwpackPackageEntry>()
  for (const item of rawPkgs) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const name = String(rec.name || rec.package || rec.id || '').trim()
    if (!name) continue
    const upd = updateMap.get(name)
    const installedVersion = String(
      rec.installed_version || rec.installedVersion || rec.current_version || rec.version || '0.0.0',
    )
    const latestVersion = String(
      upd?.latest_version ||
        upd?.target_version ||
        upd?.available_version ||
        upd?.version ||
        rec.latest_version ||
        rec.latestVersion ||
        rec.available_version ||
        installedVersion,
    )
    const held = Boolean(rec.held || heldSet.has(name))
    const updateAvailable = Boolean(
      upd ||
        rec.update_available ||
        rec.updateAvailable ||
        (latestVersion && installedVersion && latestVersion !== installedVersion),
    )
    byName.set(name, {
      name,
      kind: String(rec.kind || rec.category || 'brick'),
      installedVersion,
      latestVersion,
      updateAvailable,
      held,
      rollbackAvailable: Boolean(
        rec.rollback_available ?? rec.rollbackAvailable ?? rec.has_rollback ?? rec.previous_version,
      ),
      verified: rec.verified !== false,
      summary: sanitizeHumanDetail(String(rec.summary || rec.description || '')),
    })
  }

  for (const [name, upd] of updateMap.entries()) {
    if (!byName.has(name)) {
      const installedVersion = String(upd.installed_version || upd.current_version || '0.0.0')
      const latestVersion = String(upd.latest_version || upd.target_version || upd.version || installedVersion)
      byName.set(name, {
        name,
        kind: String(upd.kind || 'brick'),
        installedVersion,
        latestVersion,
        updateAvailable: true,
        held: Boolean(upd.held || heldSet.has(name)),
        rollbackAvailable: Boolean(upd.rollback_available ?? upd.previous_version),
        verified: upd.verified !== false,
        summary: sanitizeHumanDetail(String(upd.summary || upd.description || '')),
      })
    }
  }

  const packages = byName.size > 0 ? Array.from(byName.values()) : STATIC_AWPACK_PACKAGES.map((p) => ({ ...p }))
  const rawAwcode = (obj.awcode && typeof obj.awcode === 'object' ? obj.awcode : {}) as Record<string, unknown>
  const awcodePkg = packages.find((p) => p.name === 'awcode')
  const awcodeInstalled = Boolean(rawAwcode.installed ?? rawAwcode.present ?? rawAwcode.available ?? false)
  const awcodeVer = String(rawAwcode.version || rawAwcode.installed_version || awcodePkg?.installedVersion || '0.1.0')
  const awcodeLatest = String(rawAwcode.latest_version || awcodePkg?.latestVersion || awcodeVer)

  const updatesCount =
    typeof obj.updates_count === 'number'
      ? obj.updates_count
      : typeof obj.available_count === 'number'
        ? obj.available_count
        : typeof obj.available_updates === 'number'
          ? obj.available_updates
          : packages.filter((p) => p.updateAvailable && !p.held).length

  const reposArr = Array.isArray(obj.repos) ? (obj.repos as Record<string, unknown>[]) : []
  const repoId = String(
    obj.repo_id ||
      (obj.repo && typeof obj.repo === 'object' ? (obj.repo as Record<string, unknown>).id : obj.repo) ||
      reposArr[0]?.id ||
      'aitherium-official',
  )

  return {
    live: true,
    repoId,
    signedPackageCount: Number(obj.signed_package_count || obj.repo_package_count || obj.total_packages || 45),
    lastCheckedAt: typeof obj.last_checked_at === 'string'
      ? obj.last_checked_at
      : typeof obj.checked_at === 'string'
        ? obj.checked_at
        : typeof obj.updated_at === 'string'
          ? obj.updated_at
          : null,
    packages,
    updatesCount,
    awcode: {
      installed: awcodeInstalled,
      version: awcodeVer,
      latestVersion: awcodeLatest,
      updateAvailable: Boolean(rawAwcode.update_available ?? awcodePkg?.updateAvailable ?? awcodeLatest !== awcodeVer),
      binaryPath: String(rawAwcode.binary_path || rawAwcode.path || '~/.local/bin/awcode'),
    },
  }
}

export function ConnectWorkspaceWindow({
  workspace = 'openaw',
  accentHex,
  osTier,
  initialTab = 'aither_stack',
  aitherStack = null,
  initialAwpackStatus = null,
  onTabChange,
  onOpenMcpStudio,
  onOpenTerminal,
  onOpenEditions,
}: ConnectWorkspaceWindowProps) {
  const resolvedTier = useResolvedSovereignTier(osTier, 'uprizeos')
  const tierCaps = useMemo(() => getTierCapabilities(resolvedTier, 'uprizeos'), [resolvedTier])
  const showDevAwpackStack = tierCaps.openCopilot
  const editionSpec = useMemo(() => getOsEditionSpec(resolvedTier), [resolvedTier])

  const activeAccent = accentHex ? `var(--dg-accent, ${accentHex})` : 'var(--dg-accent, #38bdf8)'
  const surfaceBg = 'color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 82%, transparent)'
  const elevatedBg = 'var(--dg-bg-elevated, #141824)'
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
  const [awpack, setAwpack] = useState<AwpackManagerSnapshot>(() => getStaticAwpackSnapshot(initialAwpackStatus))
  const [dryRunPreview, setDryRunPreview] = useState<string | null>(null)

  // Tab 3: Remote MCP form
  const [mcpName, setMcpName] = useState('')
  const [mcpUrl, setMcpUrl] = useState('')
  const [mcpAuthMode, setMcpAuthMode] = useState<'oauth2_pkce' | 'aither_secrets' | 'none'>('oauth2_pkce')
  const [mcpEnvelope, setMcpEnvelope] = useState('demiurge')
  const [mcpSampleTools, setMcpSampleTools] = useState<string[]>([])
  const [mcpTouched, setMcpTouched] = useState(false)

  // Tab 4: Local mcp.json paste
  const [localJsonInput, setLocalJsonInput] = useState('')

  // Tab 5: External A2A / ACP Agent form
  const [agentName, setAgentName] = useState('')
  const [agentProtocol, setAgentProtocol] = useState<'a2a' | 'acp'>('a2a')
  const [agentCardUrl, setAgentCardUrl] = useState('')
  const [agentCommand, setAgentCommand] = useState('')
  const [agentNamespaces, setAgentNamespaces] = useState('docs.*, search.*')
  const [agentMaxHops, setAgentMaxHops] = useState<number>(4)
  const [agentTouched, setAgentTouched] = useState(false)

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    setWsSlug(sanitizeWorkspaceSlug(workspace))
  }, [workspace])

  // Escape dismisses inline diff preview or toast banner cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (dryRunPreview) {
        e.stopPropagation()
        setDryRunPreview(null)
        return
      }
      if (banner) {
        e.stopPropagation()
        setBanner(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dryRunPreview, banner])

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

  const refreshStatus = useCallback(
    async (targetWs = wsSlug) => {
      const cleanWs = sanitizeWorkspaceSlug(targetWs)
      if (!isPlatformBridgeAvailable()) {
        setLiveBridge(false)
        setStack(aitherStack && aitherStack.workspace === cleanWs ? aitherStack : getStaticConnectStack(cleanWs))
        setStatus((prev) => {
          const nextBase = getStaticConnectStatus(cleanWs)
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
        const [statusRes, stackRes, awpackRes] = await Promise.all([
          fetchConnectStatus(cleanWs),
          fetchConnectStack(cleanWs),
          platformFetch<Record<string, unknown>>(
            `/api/awpack/status?tier=${encodeURIComponent(resolvedTier)}`,
            { timeoutMs: 5000 },
          ),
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
        if (awpackRes.ok && awpackRes.data) {
          const parsed = normalizeAwpackPayload(awpackRes.data)
          if (parsed) setAwpack(parsed)
          bridgeOk = true
        } else if (!initialAwpackStatus) {
          setAwpack(getStaticAwpackSnapshot(null))
        }
        setLiveBridge(bridgeOk)
      } finally {
        setLoading(false)
      }
    },
    [aitherStack, initialAwpackStatus, resolvedTier, wsSlug],
  )

  const handleAwpackCheck = async () => {
    setBusy('awpack:check')
    try {
      if (!isPlatformBridgeAvailable()) {
        await copyText('awpack-check', 'awpack repo sync && awpack check', 'awpack check command')
        return
      }
      const res = await platformFetch<Record<string, unknown>>('/api/awpack/check', {
        method: 'POST',
        body: { sync: true, tier: resolvedTier },
        timeoutMs: 30000,
      })
      if (res.ok && res.data) {
        const parsed = normalizeAwpackPayload(res.data)
        if (parsed) {
          setAwpack(parsed)
          setBanner({
            kind: 'ok',
            text:
              parsed.updatesCount > 0
                ? `Checked ${parsed.repoId}: ${parsed.updatesCount} signed update(s) ready to apply.`
                : `Checked ${parsed.repoId}: all installed packages are up to date.`,
          })
          return
        }
      }
      setBanner({ kind: 'err', text: res.error || 'Could not sync signed awpack repositories.' })
    } finally {
      setBusy(null)
    }
  }

  const handleAwpackUpgrade = async (pkgName?: string) => {
    const key = pkgName ? `awpack:upgrade:${pkgName}` : 'awpack:upgrade:all'
    setBusy(key)
    try {
      if (!isPlatformBridgeAvailable()) {
        const cmd = pkgName
          ? `awpack upgrade --package ${pkgName} --apply --execute`
          : 'awpack upgrade --apply --execute'
        await copyText(key, cmd, pkgName ? `${pkgName} upgrade command` : 'awpack upgrade command')
        return
      }
      const res = await platformFetch<Record<string, unknown>>('/api/awpack/upgrade', {
        method: 'POST',
        body: pkgName
          ? { apply: true, execute: true, package: pkgName, packages: [pkgName], tier: resolvedTier }
          : { apply: true, execute: true, tier: resolvedTier },
        timeoutMs: 90000,
      })
      if (res.ok) {
        const parsed = normalizeAwpackPayload(res.data)
        if (parsed) setAwpack(parsed)
        else await refreshStatus(wsSlug)
        setBanner({
          kind: 'ok',
          text: pkgName
            ? `Applied signed awpack update for ${pkgName}.`
            : 'Applied all available signed awpack updates.',
        })
        return
      }
      setBanner({ kind: 'err', text: res.error || `Failed to upgrade ${pkgName || 'awpack packages'}.` })
    } finally {
      setBusy(null)
    }
  }

  const handleAwpackHold = async (pkg: AwpackPackageEntry) => {
    const nextHold = !pkg.held
    const key = `awpack:hold:${pkg.name}`
    setBusy(key)
    try {
      if (!isPlatformBridgeAvailable()) {
        const cmd = nextHold ? `awpack hold ${pkg.name}` : `awpack unhold ${pkg.name}`
        await copyText(key, cmd, `${pkg.name} ${nextHold ? 'hold' : 'unhold'} command`)
        return
      }
      const res = await platformFetch<Record<string, unknown>>('/api/awpack/hold', {
        method: 'POST',
        body: { package: pkg.name, hold: nextHold, action: nextHold ? 'hold' : 'unhold', tier: resolvedTier },
        timeoutMs: 15000,
      })
      if (res.ok) {
        const parsed = normalizeAwpackPayload(res.data)
        if (parsed) {
          setAwpack(parsed)
        } else {
          setAwpack((prev) => {
            const nextPkgs = prev.packages.map((p) => (p.name === pkg.name ? { ...p, held: nextHold } : p))
            return {
              ...prev,
              packages: nextPkgs,
              updatesCount: nextPkgs.filter((p) => p.updateAvailable && !p.held).length,
            }
          })
        }
        setBanner({
          kind: 'ok',
          text: nextHold
            ? `Pinned ${pkg.name} at v${pkg.installedVersion} (skipped during automatic upgrades).`
            : `Released hold on ${pkg.name}.`,
        })
        return
      }
      setBanner({ kind: 'err', text: res.error || `Could not update hold state for ${pkg.name}.` })
    } finally {
      setBusy(null)
    }
  }

  const handleAwpackRollback = async (pkg: AwpackPackageEntry) => {
    const key = `awpack:rollback:${pkg.name}`
    setBusy(key)
    try {
      if (!isPlatformBridgeAvailable()) {
        await copyText(key, `awpack rollback --execute ${pkg.name}`, `${pkg.name} rollback command`)
        return
      }
      const res = await platformFetch<Record<string, unknown>>('/api/awpack/rollback', {
        method: 'POST',
        body: { package: pkg.name, execute: true, tier: resolvedTier },
        timeoutMs: 45000,
      })
      if (res.ok) {
        const parsed = normalizeAwpackPayload(res.data)
        if (parsed) setAwpack(parsed)
        else await refreshStatus(wsSlug)
        setBanner({ kind: 'ok', text: `Rolled back ${pkg.name} to its previous signed snapshot.` })
        return
      }
      setBanner({ kind: 'err', text: res.error || `Rollback failed for ${pkg.name}.` })
    } finally {
      setBusy(null)
    }
  }

  const handleAwcodeAction = async (action: 'launch' | 'install') => {
    const key = `awcode:${action}`
    setBusy(key)
    try {
      if (!isPlatformBridgeAvailable()) {
        const cmd = action === 'install' ? 'awnix-awcode --install' : 'awnix-awcode'
        await copyText(key, cmd, `AwCode ${action} command`)
        return
      }
      if (action === 'install' && awpack.awcode.installed && awpack.awcode.updateAvailable) {
        await handleAwpackUpgrade('awcode')
        return
      }
      const res = await platformFetch<Record<string, unknown>>('/api/awcode/launch', {
        method: 'POST',
        body: { action, install: action === 'install', tier: resolvedTier },
        timeoutMs: 30000,
      })
      if (res.ok) {
        const detail = typeof res.data?.detail === 'string' ? res.data.detail : ''
        setBanner({
          kind: 'ok',
          text:
            detail ||
            (action === 'install'
              ? 'AwCode native IDE install/update triggered via local bridge.'
              : 'Focused or launched AwCode Native IDE.'),
        })
        if (action === 'install') await refreshStatus(wsSlug)
        return
      }
      setBanner({ kind: 'err', text: res.error || `Could not ${action} AwCode Native IDE.` })
    } finally {
      setBusy(null)
    }
  }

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
                  : `Bound ${label} to w/${wsSlug} (private local store, zero raw tokens).`,
          })
          return
        }
        setBanner({ kind: 'err', text: res.error || `Failed to ${action} ${component}.` })
        return
      }
      if (action === 'probe') {
        await refreshStatus(wsSlug)
        setBanner({
          kind: 'info',
          text: `Cloud web view refreshed for w/${wsSlug} — run the workspace connect command locally to bind.`,
        })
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
              text: `Connected ${harness} to ${res.data.mcp_url || status.mcp_url} (routed search, atomic backup saved).`,
            })
            await refreshStatus(wsSlug)
          }
          return
        }
        setBanner({ kind: 'err', text: res.error || `Failed to wire ${harness}.` })
        return
      }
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
    setMcpTouched(false)
    setBanner({ kind: 'info', text: `Prefilled ${preset.name} preset — review and click Connect Remote MCP.` })
  }

  const remoteUrlCheck = useMemo(() => {
    if (!mcpUrl.trim()) return null
    return validateRemoteHttpsUrl(mcpUrl)
  }, [mcpUrl])

  const remoteFormErrors = useMemo(() => {
    const nameError = !mcpName.trim() ? 'Enter a connector name (for example, Linear or GitHub).' : null
    const urlError = !mcpUrl.trim()
      ? 'Enter a remote HTTPS Streamable-HTTP MCP URL.'
      : remoteUrlCheck && !remoteUrlCheck.ok
        ? remoteUrlCheck.error || 'Enter a valid public HTTPS URL.'
        : null
    return { nameError, urlError }
  }, [mcpName, mcpUrl, remoteUrlCheck])

  const handleRegisterRemoteMcp = async (e: React.FormEvent) => {
    e.preventDefault()
    setMcpTouched(true)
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
          : [
              `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_list_items`,
              `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_create_item`,
            ]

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
          setBanner({ kind: 'ok', text: `Connected remote MCP "${cleanName}" — indexed into routed search.` })
          setMcpName('')
          setMcpUrl('')
          setMcpSampleTools([])
          setMcpTouched(false)
          await refreshStatus(wsSlug)
          return
        }
        setBanner({ kind: 'err', text: res.error || 'Remote MCP registration failed.' })
        return
      }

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
      setMcpTouched(false)
      setBanner({
        kind: 'info',
        text: `Validated "${cleanName}" (${rec.read_tools_count} read-auto · ${rec.write_tools_count} write-gated) — connect local workstation to persist.`,
      })
    } finally {
      setBusy(null)
    }
  }

  const parsedLocalJson = useMemo(() => {
    if (!localJsonInput.trim()) return null
    return parseMcpJsonSnippet(localJsonInput)
  }, [localJsonInput])

  const handleRegisterLocalMcpJson = async (e?: React.FormEvent) => {
    e?.preventDefault()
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
        text: `Validated ${added.length} local MCP server(s) (env values stripped, awrun + awwall confined) — pair via a30.link to run.`,
      })
    } finally {
      setBusy(null)
    }
  }

  const agentCardUrlCheck = useMemo(() => {
    if (agentProtocol !== 'a2a' || !agentCardUrl.trim()) return null
    return validateRemoteHttpsUrl(agentCardUrl)
  }, [agentProtocol, agentCardUrl])

  const agentFormErrors = useMemo(() => {
    const nameError = !agentName.trim() ? 'Enter an agent name (for example, partner-qa-agent).' : null
    const endpointError =
      agentProtocol === 'a2a'
        ? !agentCardUrl.trim()
          ? 'Enter an HTTPS Agent Card URL ending in /.well-known/agent.json.'
          : agentCardUrlCheck && !agentCardUrlCheck.ok
            ? agentCardUrlCheck.error || 'Valid HTTPS Agent Card URL required.'
            : null
        : !agentCommand.trim()
          ? 'Enter a local ACP command or binary name.'
          : null
    return { nameError, endpointError }
  }, [agentName, agentProtocol, agentCardUrl, agentCardUrlCheck, agentCommand])

  const handleRegisterExternalAgent = async (e: React.FormEvent) => {
    e.preventDefault()
    setAgentTouched(true)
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
          setBanner({
            kind: 'ok',
            text: `Registered ${agentProtocol.toUpperCase()} agent "${cleanName}" (<= ${clampedHops} read hops, write-gated).`,
          })
          setAgentName('')
          setAgentCardUrl('')
          setAgentCommand('')
          setAgentTouched(false)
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
      setAgentTouched(false)
      setBanner({
        kind: 'info',
        text: `Staged ${agentProtocol.toUpperCase()} agent "${cleanName}" with envelope [${rec.allowed_namespaces.join(', ')}] — connect local workstation to persist.`,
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
  const isBusyOrLoading = loading || busy !== null

  return (
    <div
      data-connect-workspace-window="true"
      className="relative flex h-full min-h-0 flex-col overflow-hidden text-[var(--dg-fg,#f1f5f9)]"
      style={{ backgroundColor: deepBg }}
    >
      <style>{`
        @keyframes dgConnectProgress {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
        .dg-connect-progress-bar {
          animation: dgConnectProgress 1.15s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .dg-connect-details > summary::-webkit-details-marker { display: none; }
        .dg-connect-details[open] .dg-connect-chevron { transform: rotate(180deg); }
        @media (prefers-reduced-motion: reduce) {
          .dg-connect-progress-bar { animation: none; transform: translateX(0); width: 100%; opacity: 0.45; }
        }
        [data-reduce-motion="true"] .dg-connect-progress-bar {
          animation: none;
          transform: translateX(0);
          width: 100%;
          opacity: 0.45;
        }
      `}</style>

      {/* Specular top hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none h-px w-full shrink-0"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.14) 35%, rgba(255,255,255,0.14) 65%, transparent 100%)',
        }}
      />

      {/* ── Architectural Header Bar ── */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.09]"
              style={{ backgroundColor: elevatedBg }}
            >
              <Plug className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} style={{ color: activeAccent }} />
            </span>
            <h2 className="truncate text-[15px] font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
              Connect to Workspace
            </h2>
          </div>

          <label className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.02] px-2 py-0.5 font-mono text-[11px] text-[var(--dg-muted,#7b8ba1)]">
            <span>w/</span>
            <input
              aria-label="Workspace slug"
              value={wsSlug}
              onChange={(e) => setWsSlug(sanitizeWorkspaceSlug(e.target.value))}
              className={`w-24 bg-transparent py-0.5 text-[11px] text-[var(--dg-fg,#f1f5f9)] outline-none ${FOCUS_RING} rounded`}
            />
          </label>

          <StatusPill
            tone={liveBridge ? 'good' : 'warn'}
            label={liveBridge ? 'live · local bridge' : 'web · copy & pair'}
            title={
              liveBridge
                ? 'Connected directly to the local Aither workspace bridge.'
                : 'Cloud preview mode — copy workspace commands or pair a workstation via a30.link.'
            }
            dataAttr={{ 'data-connect-bridge-status': 'true' }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
          <button
            type="button"
            data-connect-copy-mcp-url="true"
            onClick={() => void copyText('mcp-url', status.mcp_url, 'workspace MCP URL')}
            className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-150 hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
            title="Copy scoped Streamable-HTTP MCP URL"
          >
            <span className="max-w-[240px] truncate">{status.mcp_url}</span>
            {copiedKey === 'mcp-url' ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" strokeWidth={1.7} />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            )}
          </button>
          {onOpenMcpStudio && (
            <button
              type="button"
              onClick={onOpenMcpStudio}
              className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-150 hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
            >
              <Wrench className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
              <span>MCP Studio</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshStatus(wsSlug)}
            disabled={loading}
            className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-150 hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] disabled:opacity-45 ${FOCUS_RING}`}
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" strokeWidth={1.6} />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            )}
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Non-jumping top loading hairline */}
      <div className="relative h-[2px] w-full shrink-0 overflow-hidden bg-transparent" aria-hidden="true">
        {isBusyOrLoading && (
          <div
            className="dg-connect-progress-bar h-full w-1/3 rounded-full"
            style={{ backgroundColor: activeAccent }}
          />
        )}
      </div>

      {/* ── Compact Hairline Telemetry Strip ── */}
      <div className="grid shrink-0 grid-cols-2 border-b border-white/[0.07] bg-white/[0.015] font-mono text-[11px] tabular-nums sm:grid-cols-4 sm:divide-x sm:divide-white/[0.07]">
        <div className="flex items-baseline justify-between px-5 py-2.5 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Aither Stack</span>
          <span className="text-[12px] font-medium text-[var(--dg-fg,#f1f5f9)]">
            {stack.connected_count}/{stack.total} wired · {stack.healthy_count} live
          </span>
        </div>
        <div className="flex items-baseline justify-between px-5 py-2.5 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">Coding Harnesses</span>
          <span className="text-[12px] font-medium text-[var(--dg-fg,#f1f5f9)]">
            {connectedHarnessesCount} wired · {installedHarnessesCount} detected
          </span>
        </div>
        <div className="flex items-baseline justify-between px-5 py-2.5 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">BYO MCPs</span>
          <span className="text-[12px] font-medium text-[var(--dg-fg,#f1f5f9)]">
            {status.connected_mcps.length} connected · {MCP_META_TOOLS.length} routed
          </span>
        </div>
        <div className="flex items-baseline justify-between px-5 py-2.5 sm:flex-col sm:gap-0.5">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">External Agents</span>
          <span className="text-[12px] font-medium text-[var(--dg-fg,#f1f5f9)]">{status.connected_agents.length} A2A / ACP</span>
        </div>
      </div>

      {/* ── Feedback Toast Banner ── */}
      {banner && (
        <div
          role="status"
          aria-live="polite"
          data-connect-banner="true"
          className={`flex shrink-0 items-center justify-between gap-3 border-b px-5 py-2 text-[11.5px] ${
            banner.kind === 'err'
              ? 'border-rose-400/20 bg-rose-500/10 text-rose-200'
              : banner.kind === 'ok'
                ? 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200'
                : 'border-white/[0.08] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            {banner.kind === 'err' ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-300" strokeWidth={1.7} />
            ) : banner.kind === 'ok' ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" strokeWidth={1.7} />
            ) : (
              <StatusDot tone="warn" />
            )}
            <span className="truncate">{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className={`shrink-0 rounded-md p-1 text-current opacity-75 transition-opacity hover:opacity-100 ${FOCUS_RING}`}
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>
      )}

      {/* ── 5 Clean Underline Segmented Tabs ── */}
      <div
        role="tablist"
        aria-label="Workspace connection categories"
        className="flex shrink-0 items-center gap-5 overflow-x-auto border-b border-white/[0.08] px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {(
          [
            {
              id: 'aither_stack' as ConnectWorkspaceTab,
              label: 'Aither Stack',
              count: `${stack.connected_count}/${stack.total}`,
              icon: Layers,
            },
            {
              id: 'harnesses' as ConnectWorkspaceTab,
              label: 'Coding Agents',
              count: status.harnesses.length,
              icon: Code2,
            },
            {
              id: 'remote_mcp' as ConnectWorkspaceTab,
              label: 'Remote MCPs',
              count: status.connected_mcps.filter((m) => m.transport === 'http').length,
              icon: Globe,
            },
            {
              id: 'local_mcp' as ConnectWorkspaceTab,
              label: 'Local PC & mcp.json',
              count: status.connected_mcps.filter((m) => m.transport === 'stdio').length,
              icon: Laptop,
            },
            {
              id: 'external_agents' as ConnectWorkspaceTab,
              label: 'External Agents (A2A / ACP)',
              count: status.connected_agents.length,
              icon: Bot,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-connect-tab={item.id}
              onClick={() => selectTab(item.id)}
              className={`-mb-px inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 py-2.5 text-[12.5px] font-medium transition-colors duration-150 ${FOCUS_RING} ${
                active
                  ? 'text-[var(--dg-fg,#f1f5f9)]'
                  : 'border-transparent text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg-dim,#94a3b8)]'
              }`}
              style={active ? { borderBottomColor: activeAccent } : undefined}
            >
              <Icon
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={1.6}
                style={active ? { color: activeAccent } : undefined}
              />
              <span>{item.label}</span>
              <span className="rounded-full bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                {item.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* ── Tab Viewport ── */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-14">
        {/* ════════════════════════════════════════════════════════════════
            TAB 1 · AITHER STACK (awdk · awsh · awnode · awdaemons)
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'aither_stack' && (
          <div className="space-y-4" data-connect-panel="aither_stack">
            {/* Single-CTA Stack Action Row */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <button
                  type="button"
                  data-connect-stack-all="true"
                  disabled={busy === 'stack:all:connect'}
                  onClick={() => void handleStackAction('all', 'connect')}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 font-medium text-[#07080b] transition-opacity duration-150 hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                  style={{ backgroundColor: activeAccent }}
                >
                  {busy === 'stack:all:connect' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" strokeWidth={1.7} />
                  ) : (
                    <Layers className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                  )}
                  <span>{liveBridge ? 'Connect Full Stack' : 'Copy Full Stack Command'}</span>
                </button>
                <button
                  type="button"
                  data-connect-stack-copy-cmd="true"
                  onClick={() =>
                    void copyText(
                      'stack-cmd-all',
                      stack.stack_command || `adk connect w/${wsSlug} --stack`,
                      'stack connect command',
                    )
                  }
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-150 hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                >
                  {copiedKey === 'stack-cmd-all' ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" strokeWidth={1.7} />
                  ) : (
                    <Copy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                  )}
                  <span>Copy Stack Cmd</span>
                </button>
                <button
                  type="button"
                  data-connect-stack-copy-install="true"
                  onClick={() =>
                    void copyText(
                      'stack-install',
                      stack.install_command || AITHER_STACK_INSTALL_COMMAND,
                      'Aither Stack install command',
                    )
                  }
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-150 hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                >
                  <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                  <span>Copy Install</span>
                </button>
                <button
                  type="button"
                  data-connect-stack-reprobe="true"
                  disabled={busy === 'stack:all:probe' || loading}
                  onClick={() => void handleStackAction('all', 'probe')}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-150 hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] disabled:opacity-45 ${FOCUS_RING}`}
                >
                  {busy === 'stack:all:probe' || loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" strokeWidth={1.6} />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                  )}
                  <span>Re-Probe</span>
                </button>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                <Shield className="h-3.5 w-3.5 shrink-0 text-emerald-300/80" strokeWidth={1.6} />
                <span>Private local bindings · zero raw secrets on disk</span>
              </span>
            </div>

            {/* OS Edition & Commercial Licensing Posture */}
            <section
              data-connect-edition-card={editionSpec.id}
              className="rounded-xl border border-white/[0.08] p-4"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                      {editionSpec.label} Edition &amp; Licensing
                    </h3>
                    <StatusPill
                      tone={editionSpec.pricing.free_forever ? 'good' : 'warn'}
                      label={
                        editionSpec.pricing.free_forever
                          ? 'Free Forever'
                          : `${editionSpec.classificationLabel} · ${editionSpec.priceBadge}`
                      }
                      title={editionSpec.renewalNote}
                    />
                  </div>
                  <p className="mt-1 text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                    {editionSpec.pricing.free_forever
                      ? `Pure HearthOS ISO (${HOMEOS_ISO_VERSION}) is free forever with zero account required. Create a free openaw.org account for cloud research or upgrade anytime.`
                      : `${editionSpec.renewalNote}. 100% step-up credit toward higher editions and a zero-bricking guarantee back to Free HearthOS.`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                  {editionSpec.pricing.free_forever ? (
                    <>
                      <a
                        href={HOMEOS_ISO_RELEASE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-connect-homeos-iso="true"
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium text-[#07080b] transition-opacity hover:opacity-90 ${FOCUS_RING}`}
                        style={{ backgroundColor: activeAccent }}
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                        <span>Pure HearthOS ISO</span>
                      </a>
                      <a
                        href={OPENAW_SIGNUP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-connect-openaw-cta="true"
                        className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-3 py-1.5 text-[var(--dg-fg,#f1f5f9)] transition-colors hover:border-white/[0.18] hover:bg-white/[0.08] ${FOCUS_RING}`}
                      >
                        <span>Free openaw.org</span>
                        <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.6} />
                      </a>
                    </>
                  ) : (
                    <>
                      <a
                        href={editionSpec.pricing.checkout_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-connect-shop-cta="true"
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium text-[#07080b] transition-opacity hover:opacity-90 ${FOCUS_RING}`}
                        style={{ backgroundColor: activeAccent }}
                      >
                        <span>Upgrade on AitherShop</span>
                        <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.7} />
                      </a>
                      <button
                        type="button"
                        data-connect-signin-cmd="true"
                        onClick={() =>
                          void copyText('edition-signin', DEFAULT_SIGNIN_CMD, 'Aitherium sign-in command')
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-2.5 py-1.5 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)] transition-colors hover:border-white/[0.18] hover:bg-white/[0.08] ${FOCUS_RING}`}
                      >
                        {copiedKey === 'edition-signin' ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" strokeWidth={1.7} />
                        ) : (
                          <Copy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                        )}
                        <span>Sign in: {DEFAULT_SIGNIN_CMD}</span>
                      </button>
                    </>
                  )}
                  {onOpenEditions ? (
                    <button
                      type="button"
                      data-connect-compare-editions="true"
                      onClick={() => onOpenEditions(editionSpec.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.03] px-2.5 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                    >
                      <span>Compare Editions</span>
                    </button>
                  ) : (
                    <a
                      href={AITHERSHOP_BASE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.03] px-2.5 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                    >
                      <span>AitherShop</span>
                      <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.6} />
                    </a>
                  )}
                </div>
              </div>
            </section>

            {/* 4 Canonical Aither Stack Components */}
            <section
              className="overflow-hidden rounded-xl border border-white/[0.08]"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
                <div>
                  <h3 className="text-[13.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                    Native Aither Stack Components
                  </h3>
                  <p className="mt-0.5 text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                    Core workspace runtimes and mesh services bound to w/{wsSlug}.
                  </p>
                </div>
                <StatusPill
                  tone={stack.healthy_count > 0 ? 'good' : 'muted'}
                  label={`${stack.connected_count}/${stack.total} bound`}
                  title="Components currently bound to this workspace"
                />
              </div>

              <div className="divide-y divide-white/[0.06]">
                {stack.components.map((comp: AitherStackComponentInfo) => {
                  const isConnected = comp.connected || comp.status === 'connected'
                  const statusMeta = describeStackStatus(comp)
                  const cleanDetail = sanitizeHumanDetail(comp.detail)
                  const portText = comp.port
                    ? String(comp.port).startsWith(':')
                      ? String(comp.port)
                      : `:${comp.port}`
                    : null
                  return (
                    <div
                      key={comp.id}
                      data-connect-stack-component={comp.id}
                      className="px-4 py-3.5 transition-colors duration-150 hover:bg-white/[0.02]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <StackComponentIcon id={comp.id} />
                            <span className="font-mono text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                              {comp.name}
                            </span>
                            <StatusPill tone={statusMeta.tone} label={statusMeta.label} title={statusMeta.hint} />
                          </div>
                          <div className="mt-1 text-[12px] text-[var(--dg-fg-dim,#94a3b8)]">
                            {comp.role}
                          </div>
                          {cleanDetail && (
                            <div className="mt-0.5 text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                              {cleanDetail}
                            </div>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px]">
                          {liveBridge && (
                            <>
                              <button
                                type="button"
                                data-connect-stack-btn={comp.id}
                                disabled={busy === `stack:${comp.id}:connect`}
                                onClick={() => void handleStackAction(comp.id, 'connect')}
                                className={`rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[var(--dg-accent,#38bdf8)] transition-colors hover:bg-white/[0.08] disabled:opacity-45 ${FOCUS_RING}`}
                              >
                                {isConnected ? 'Re-Sync' : 'Connect'}
                              </button>
                              {isConnected && (
                                <button
                                  type="button"
                                  disabled={busy === `stack:${comp.id}:disconnect`}
                                  onClick={() => void handleStackAction(comp.id, 'disconnect')}
                                  className={`rounded-md px-2 py-1 text-[var(--dg-muted,#7b8ba1)] transition-colors hover:bg-white/[0.05] hover:text-rose-300 disabled:opacity-45 ${FOCUS_RING}`}
                                >
                                  Unbind
                                </button>
                              )}
                            </>
                          )}
                          <button
                            type="button"
                            data-copy-stack-cmd={comp.id}
                            onClick={() =>
                              void copyText(`stack-cmd:${comp.id}`, comp.command, `${comp.name} connect command`)
                            }
                            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.15] hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                          >
                            {copiedKey === `stack-cmd:${comp.id}` ? (
                              <Check className="h-3 w-3 shrink-0 text-emerald-300" strokeWidth={1.7} />
                            ) : (
                              <Copy className="h-3 w-3 shrink-0" strokeWidth={1.6} />
                            )}
                            <span>Copy Cmd</span>
                          </button>
                        </div>
                      </div>

                      {/* Collapsible Technical Details (raw CLI + local port tucked away by default) */}
                      <details
                        data-connect-stack-details={comp.id}
                        className="dg-connect-details mt-2.5 rounded-lg border border-white/[0.06] bg-black/25"
                      >
                        <summary
                          className={`flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-1.5 text-[11px] text-[var(--dg-muted,#7b8ba1)] transition-colors hover:text-[var(--dg-fg-dim,#94a3b8)] ${FOCUS_RING} rounded-lg`}
                        >
                          <span>Details · CLI &amp; endpoint</span>
                          <ChevronDown className="dg-connect-chevron h-3.5 w-3.5 transition-transform duration-150" strokeWidth={1.6} />
                        </summary>
                        <div className="space-y-1.5 border-t border-white/[0.06] px-3 py-2 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[var(--dg-muted,#7b8ba1)]">Connect command</span>
                            <code className="truncate text-[var(--dg-fg,#f1f5f9)]">{comp.command}</code>
                          </div>
                          {portText && (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[var(--dg-muted,#7b8ba1)]">Local service port</span>
                              <span className="tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">{portText}</span>
                            </div>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[var(--dg-muted,#7b8ba1)]">Binding store</span>
                            <span className="text-[var(--dg-fg-dim,#94a3b8)]">
                              {stack.store_path || '~/.aither/stack_bindings.json'} (0600)
                            </span>
                          </div>
                        </div>
                      </details>
                    </div>
                  )
                })}
              </div>
            </section>

            {/* Sovereign Fleet Daemons — Calm Cards (raw ports tucked in Details) */}
            <section
              data-connect-daemons-strip="true"
              className="overflow-hidden rounded-xl border border-white/[0.08]"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                <h3 className="text-[12.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                  Sovereign Fleet Daemons
                </h3>
                <StatusPill
                  tone={stack.daemons.some((d) => d.healthy) ? 'good' : 'muted'}
                  label={`${stack.daemons.filter((d) => d.healthy).length}/${stack.daemons.length} live`}
                />
              </div>

              <div className="grid grid-cols-1 gap-px bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-3">
                {stack.daemons.map((d) => (
                  <div
                    key={d.id}
                    data-connect-daemon={d.id}
                    className="flex items-center justify-between gap-2.5 px-3.5 py-2.5"
                    style={{ backgroundColor: deepBg }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <StatusDot tone={d.healthy ? 'good' : 'muted'} />
                        <span className="truncate font-mono text-[11.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                          {d.name}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate pl-3.5 text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                        {d.role}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[9.5px] ${
                        d.healthy
                          ? 'bg-emerald-500/10 text-emerald-300'
                          : 'bg-white/[0.04] text-[var(--dg-muted,#7b8ba1)]'
                      }`}
                    >
                      {d.healthy ? 'Live' : 'Ready'}
                    </span>
                  </div>
                ))}
              </div>

              <details
                data-connect-daemons-details="true"
                className="dg-connect-details border-t border-white/[0.06] bg-black/25"
              >
                <summary
                  className={`flex cursor-pointer list-none items-center justify-between px-4 py-2 text-[11px] text-[var(--dg-muted,#7b8ba1)] transition-colors hover:text-[var(--dg-fg-dim,#94a3b8)] ${FOCUS_RING}`}
                >
                  <span>Details · Daemon ports &amp; stack command</span>
                  <ChevronDown className="dg-connect-chevron h-3.5 w-3.5 transition-transform duration-150" strokeWidth={1.6} />
                </summary>
                <div className="space-y-2 border-t border-white/[0.06] px-4 py-2.5 font-mono text-[10.5px]">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--dg-fg-dim,#94a3b8)]">
                    <span className="text-[var(--dg-muted,#7b8ba1)]">Full stack command</span>
                    <code className="text-[var(--dg-fg,#f1f5f9)]">{stack.stack_command}</code>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {stack.daemons.map((d) => (
                      <div
                        key={`port-${d.id}`}
                        className="flex items-center justify-between rounded-md border border-white/[0.06] bg-white/[0.02] px-2.5 py-1 text-[10px]"
                      >
                        <span className="truncate text-[var(--dg-fg-dim,#94a3b8)]">{d.name}</span>
                        <span className="tabular-nums text-[var(--dg-muted,#7b8ba1)]">:{d.port}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </details>
            </section>

            {/* Cloud / Remote Workstation Quick-Start Card */}
            {!liveBridge && (
              <section
                data-connect-stack-web-fallback="true"
                className="overflow-hidden rounded-xl border border-white/[0.08]"
                style={{ backgroundColor: surfaceBg }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                      Connect a remote workstation to <span className="font-mono">w/{wsSlug}</span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                      Downloads the verified installer first, then binds your Aither Stack with zero inbound ports.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        'stack-bootstrap',
                        `${stack.install_command || AITHER_STACK_INSTALL_COMMAND} && ${stack.stack_command}`,
                        'bootstrap + stack command',
                      )
                    }
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.12] bg-white/[0.04] px-3 py-1.5 font-mono text-[11px] text-[var(--dg-accent,#38bdf8)] transition-colors hover:bg-white/[0.08] ${FOCUS_RING}`}
                  >
                    {copiedKey === 'stack-bootstrap' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-300" strokeWidth={1.7} />
                    ) : (
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                    )}
                    <span>Copy One-Liner</span>
                  </button>
                </div>

                <details
                  data-connect-bootstrap-details="true"
                  className="dg-connect-details border-t border-white/[0.06] bg-black/25"
                >
                  <summary
                    className={`flex cursor-pointer list-none items-center justify-between px-4 py-2 text-[11px] text-[var(--dg-muted,#7b8ba1)] transition-colors hover:text-[var(--dg-fg-dim,#94a3b8)] ${FOCUS_RING}`}
                  >
                    <span>Details · Inspect bootstrap command</span>
                    <ChevronDown className="dg-connect-chevron h-3.5 w-3.5 transition-transform duration-150" strokeWidth={1.6} />
                  </summary>
                  <div className="overflow-x-auto border-t border-white/[0.06] px-4 py-2.5 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                    <code>
                      {stack.install_command || AITHER_STACK_INSTALL_COMMAND} &amp;&amp; {stack.stack_command}
                    </code>
                  </div>
                </details>
              </section>
            )}

            {/* ── Tier-Aware awpack Package Manager & AwCode Native IDE ── */}
            {!showDevAwpackStack ? (
              <section
                data-awpack-homeos-card="true"
                className="overflow-hidden rounded-xl border border-white/[0.08]"
                style={{ backgroundColor: surfaceBg }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Package className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} style={{ color: activeAccent }} />
                      <h3 className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                        System &amp; UI Updates
                      </h3>
                      <StatusPill
                        tone={awpack.updatesCount > 0 ? 'warn' : 'good'}
                        label={
                          awpack.updatesCount > 0
                            ? `${awpack.updatesCount} update${awpack.updatesCount === 1 ? '' : 's'} ready`
                            : 'Up to date'
                        }
                      />
                    </div>
                    <p className="mt-1 text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                      Ed25519-signed AitherOS &amp; Hearth UI updates. Full developer stack and AwCode unlock on AitherOS (Tier 2+).
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px]">
                    <button
                      type="button"
                      data-awpack-check-btn="true"
                      disabled={busy === 'awpack:check'}
                      onClick={() => void handleAwpackCheck()}
                      className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] disabled:opacity-45 ${FOCUS_RING}`}
                    >
                      {busy === 'awpack:check' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
                      )}
                      <span>Check for Updates</span>
                    </button>
                    {awpack.updatesCount > 0 && (
                      <button
                        type="button"
                        data-awpack-apply-all-btn="true"
                        disabled={busy === 'awpack:upgrade:all'}
                        onClick={() => void handleAwpackUpgrade('aitheros-ui')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                        style={{ backgroundColor: activeAccent }}
                      >
                        <ArrowUpCircle className="h-3.5 w-3.5" strokeWidth={1.7} />
                        <span>Apply Update</span>
                      </button>
                    )}
                  </div>
                </div>
              </section>
            ) : (
              <>
                {/* Dedicated AwCode Native IDE Launch / Install Row */}
                <section
                  data-connect-awcode-row="true"
                  className="overflow-hidden rounded-xl border border-white/[0.08]"
                  style={{ backgroundColor: surfaceBg }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.09]"
                          style={{ backgroundColor: elevatedBg }}
                        >
                          <Code2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} style={{ color: activeAccent }} />
                        </span>
                        <h3 className="text-[13.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                          awcode + awcopilot Native IDE
                        </h3>
                        <StatusPill
                          tone={
                            awpack.awcode.updateAvailable
                              ? 'warn'
                              : awpack.awcode.installed
                                ? 'good'
                                : 'muted'
                          }
                          label={
                            awpack.awcode.updateAvailable
                              ? `v${awpack.awcode.version} → v${awpack.awcode.latestVersion}`
                              : awpack.awcode.installed
                                ? `Installed · v${awpack.awcode.version}`
                                : `Ready · v${awpack.awcode.latestVersion}`
                          }
                        />
                        <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[9.5px] text-[var(--dg-muted,#7b8ba1)]">
                          {tierCaps.name} · Ed25519
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                        Native Aitherium coding IDE with singleton window focus, awsh terminal fallback, and signed awpack updates.
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 font-mono text-[11px]">
                      <button
                        type="button"
                        data-awcode-launch-btn="true"
                        disabled={busy === 'awcode:launch'}
                        onClick={() => void handleAwcodeAction('launch')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                        style={{ backgroundColor: activeAccent }}
                      >
                        {busy === 'awcode:launch' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
                        ) : (
                          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.7} />
                        )}
                        <span>{liveBridge ? 'Launch AwCode' : 'Copy Launch Cmd'}</span>
                      </button>
                      <button
                        type="button"
                        data-awcode-install-btn="true"
                        disabled={busy === 'awcode:install' || busy === 'awpack:upgrade:awcode'}
                        onClick={() => void handleAwcodeAction('install')}
                        className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] disabled:opacity-45 ${FOCUS_RING}`}
                      >
                        {busy === 'awcode:install' || busy === 'awpack:upgrade:awcode' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} />
                        ) : (
                          <Download className="h-3.5 w-3.5" strokeWidth={1.6} />
                        )}
                        <span>
                          {awpack.awcode.updateAvailable
                            ? 'Update AwCode'
                            : awpack.awcode.installed
                              ? 'Reinstall'
                              : liveBridge
                                ? 'Install AwCode'
                                : 'Copy Install Cmd'}
                        </span>
                      </button>
                    </div>
                  </div>
                </section>

                {/* Native awpack Package Manager Card */}
                <section
                  data-connect-awpack-manager="true"
                  className="overflow-hidden rounded-xl border border-white/[0.08]"
                  style={{ backgroundColor: surfaceBg }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Package className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} style={{ color: activeAccent }} />
                        <h3 className="text-[13.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                          awpack Package Manager
                        </h3>
                        <StatusPill
                          tone={awpack.updatesCount > 0 ? 'warn' : awpack.live ? 'good' : 'muted'}
                          label={
                            awpack.updatesCount > 0
                              ? `${awpack.updatesCount} update${awpack.updatesCount === 1 ? '' : 's'} ready`
                              : awpack.live
                                ? 'All up to date'
                                : `${awpack.signedPackageCount} signed packages`
                          }
                          dataAttr={{ 'data-awpack-update-pill': 'true' }}
                        />
                      </div>
                      <p className="mt-0.5 font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                        {awpack.repoId} · Ed25519 verified · {awpack.packages.length} tracked aw* packages
                        {awpack.lastCheckedAt ? ` · synced ${awpack.lastCheckedAt}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                      <button
                        type="button"
                        data-awpack-check-btn="true"
                        disabled={busy === 'awpack:check'}
                        onClick={() => void handleAwpackCheck()}
                        className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] disabled:opacity-45 ${FOCUS_RING}`}
                      >
                        {busy === 'awpack:check' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
                        )}
                        <span>Check for Updates</span>
                      </button>
                      <button
                        type="button"
                        data-awpack-apply-all-btn="true"
                        disabled={busy === 'awpack:upgrade:all' || (liveBridge && awpack.updatesCount === 0)}
                        onClick={() => void handleAwpackUpgrade()}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-[#07080b] transition-opacity hover:opacity-90 disabled:opacity-40 ${FOCUS_RING}`}
                        style={{ backgroundColor: activeAccent }}
                      >
                        {busy === 'awpack:upgrade:all' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
                        ) : (
                          <ArrowUpCircle className="h-3.5 w-3.5" strokeWidth={1.7} />
                        )}
                        <span>
                          {awpack.updatesCount > 0 ? `Apply Updates (${awpack.updatesCount})` : 'Apply Updates'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Signed aw* Stack Package Rows */}
                  <div className="divide-y divide-white/[0.06]">
                    {awpack.packages.slice(0, 8).map((pkg) => (
                      <div
                        key={pkg.name}
                        data-awpack-pkg={pkg.name}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-white/[0.02]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[12px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                              {pkg.name}
                            </span>
                            <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[var(--dg-muted,#7b8ba1)]">
                              {pkg.kind}
                            </span>
                            {pkg.updateAvailable ? (
                              <span
                                data-awpack-version-diff={pkg.name}
                                className="rounded-full border border-amber-400/35 bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] tabular-nums text-amber-200"
                              >
                                v{pkg.installedVersion} → v{pkg.latestVersion}
                              </span>
                            ) : (
                              <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-fg-dim,#94a3b8)]">
                                v{pkg.installedVersion}
                              </span>
                            )}
                            {pkg.held && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/12 px-2 py-0.5 font-mono text-[9.5px] text-amber-200">
                                <Lock className="h-2.5 w-2.5" strokeWidth={1.8} />
                                <span>Held</span>
                              </span>
                            )}
                          </div>
                          {pkg.summary && (
                            <p className="mt-0.5 truncate text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                              {pkg.summary}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10.5px]">
                          {pkg.updateAvailable && !pkg.held && (
                            <button
                              type="button"
                              data-awpack-apply-pkg={pkg.name}
                              disabled={busy === `awpack:upgrade:${pkg.name}`}
                              onClick={() => void handleAwpackUpgrade(pkg.name)}
                              className={`rounded-md border border-emerald-400/35 bg-emerald-500/12 px-2 py-1 font-medium text-emerald-200 transition-colors hover:bg-emerald-500/22 disabled:opacity-45 ${FOCUS_RING}`}
                            >
                              Apply
                            </button>
                          )}
                          <button
                            type="button"
                            data-awpack-hold-pkg={pkg.name}
                            disabled={busy === `awpack:hold:${pkg.name}`}
                            onClick={() => void handleAwpackHold(pkg)}
                            className={`inline-flex items-center gap-1 rounded-md border border-white/[0.09] bg-white/[0.03] px-2 py-1 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:bg-white/[0.08] hover:text-[var(--dg-fg,#f1f5f9)] disabled:opacity-45 ${FOCUS_RING}`}
                            title={pkg.held ? `Unhold ${pkg.name}` : `Pin ${pkg.name} to skip automatic upgrades`}
                          >
                            {pkg.held ? (
                              <Unlock className="h-3 w-3 text-amber-300" strokeWidth={1.6} />
                            ) : (
                              <Lock className="h-3 w-3" strokeWidth={1.6} />
                            )}
                            <span>{pkg.held ? 'Unhold' : 'Hold'}</span>
                          </button>
                          <button
                            type="button"
                            data-awpack-rollback-pkg={pkg.name}
                            disabled={busy === `awpack:rollback:${pkg.name}` || (liveBridge && !pkg.rollbackAvailable)}
                            onClick={() => void handleAwpackRollback(pkg)}
                            className={`inline-flex items-center gap-1 rounded-md border border-white/[0.09] bg-white/[0.03] px-2 py-1 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-amber-400/35 hover:text-amber-200 disabled:opacity-40 ${FOCUS_RING}`}
                            title={`Roll back ${pkg.name} to previous verified snapshot`}
                          >
                            <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
                            <span>Rollback</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Collapsible CLI & Signed Repo Details */}
                  <details
                    data-connect-awpack-details="true"
                    className="dg-connect-details border-t border-white/[0.06] bg-black/25"
                  >
                    <summary
                      className={`flex cursor-pointer list-none items-center justify-between px-4 py-2 text-[11px] text-[var(--dg-muted,#7b8ba1)] transition-colors hover:text-[var(--dg-fg-dim,#94a3b8)] ${FOCUS_RING}`}
                    >
                      <span>Details · awpack CLI &amp; signed repository</span>
                      <ChevronDown className="dg-connect-chevron h-3.5 w-3.5 transition-transform duration-150" strokeWidth={1.6} />
                    </summary>
                    <div className="space-y-1.5 border-t border-white/[0.06] px-4 py-2.5 font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[var(--dg-muted,#7b8ba1)]">Sync &amp; check updates</span>
                        <code className="text-[var(--dg-fg,#f1f5f9)]">awpack repo sync &amp;&amp; awpack check</code>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[var(--dg-muted,#7b8ba1)]">Apply verified upgrades</span>
                        <code className="text-[var(--dg-fg,#f1f5f9)]">awpack upgrade --apply --execute</code>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[var(--dg-muted,#7b8ba1)]">Install / focus AwCode</span>
                        <code className="text-[var(--dg-fg,#f1f5f9)]">awnix-awcode --install</code>
                      </div>
                    </div>
                  </details>
                </section>
              </>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 2 · CODING AGENTS
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'harnesses' && (
          <div className="space-y-5" data-connect-panel="harnesses">
            {/* Single-CTA Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <button
                  type="button"
                  data-connect-autowire-all="true"
                  disabled={busy === 'wire:all'}
                  onClick={() => void handleAutoWire('all', false)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-medium text-[#07080b] transition-opacity duration-150 hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                  style={{ backgroundColor: activeAccent }}
                >
                  {busy === 'wire:all' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
                  ) : (
                    <Plug className="h-3.5 w-3.5" strokeWidth={1.7} />
                  )}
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
                  className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-150 hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                >
                  <FileJson className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>Copy .mcp.json</span>
                </button>
                {onOpenTerminal && (
                  <button
                    type="button"
                    onClick={onOpenTerminal}
                    className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-150 hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  >
                    <Terminal className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>Open Terminal</span>
                  </button>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                <Shield className="h-3.5 w-3.5 shrink-0 text-emerald-300/80" strokeWidth={1.6} />
                <span>OAuth 2.1 · zero raw tokens written to disk</span>
              </span>
            </div>

            {/* 6 Coding Harnesses Hairline Table */}
            <section
              className="overflow-hidden rounded-xl border border-white/[0.08]"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
                <div>
                  <h3 className="text-[13.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                    Supported Coding Harnesses
                  </h3>
                  <p className="mt-0.5 text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                    One-click setup or clean copyable config snippets for your favorite editor.
                  </p>
                </div>
                <span className="font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                  {connectedHarnessesCount}/{status.harnesses.length} connected
                </span>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {status.harnesses.map((h: ConnectHarnessInfo) => {
                  const configPath = normalizeAntigravityPath(h)
                  const tone: SemanticTone = h.connected ? 'good' : h.installed ? 'warn' : 'muted'
                  const statusLabel = h.connected ? 'Connected' : h.installed ? 'Installed' : 'Available'
                  return (
                    <div
                      key={h.id}
                      data-connect-harness={h.id}
                      className="px-4 py-3 transition-colors duration-150 hover:bg-white/[0.02]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Code2 className="h-3.5 w-3.5 shrink-0 text-[var(--dg-fg-dim,#94a3b8)]" strokeWidth={1.6} />
                            <span className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">{h.name}</span>
                            <StatusPill tone={tone} label={statusLabel} />
                          </div>
                          <div className="mt-0.5 text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                            {h.connected
                              ? 'Connected via routed MCP gateway with automatic backups.'
                              : h.installed
                                ? 'Detected locally — ready to wire in one click.'
                                : 'Copy the command or expand Details to paste the config snippet.'}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px]">
                          {liveBridge && (
                            <>
                              <button
                                type="button"
                                disabled={busy === `wire:${h.id}`}
                                onClick={() => void handleAutoWire(h.id, false)}
                                className={`rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[var(--dg-accent,#38bdf8)] transition-colors hover:bg-white/[0.08] disabled:opacity-45 ${FOCUS_RING}`}
                              >
                                Auto-Wire
                              </button>
                              <button
                                type="button"
                                disabled={busy === `wire:${h.id}`}
                                onClick={() => void handleAutoWire(h.id, true)}
                                className={`rounded-md px-2 py-1 text-[var(--dg-muted,#7b8ba1)] transition-colors hover:bg-white/[0.05] hover:text-[var(--dg-fg,#f1f5f9)] disabled:opacity-45 ${FOCUS_RING}`}
                              >
                                Diff
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            data-copy-harness-cmd={h.id}
                            onClick={() => void copyText(`cmd:${h.id}`, h.command, `${h.name} command`)}
                            className={`inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 text-[var(--dg-fg-dim,#94a3b8)] transition-colors hover:border-white/[0.15] hover:bg-white/[0.06] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                          >
                            {copiedKey === `cmd:${h.id}` ? (
                              <Check className="h-3 w-3 text-emerald-300" strokeWidth={1.7} />
                            ) : (
                              <Copy className="h-3 w-3" strokeWidth={1.6} />
                            )}
                            <span>Copy Cmd</span>
                          </button>
                        </div>
                      </div>

                      <details
                        data-connect-harness-details={h.id}
                        className="dg-connect-details mt-2.5 rounded-lg border border-white/[0.06] bg-black/25"
                      >
                        <summary
                          className={`flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-1.5 text-[11px] text-[var(--dg-muted,#7b8ba1)] transition-colors hover:text-[var(--dg-fg-dim,#94a3b8)] ${FOCUS_RING} rounded-lg`}
                        >
                          <span className="truncate font-mono text-[10.5px]">Details · {configPath}</span>
                          <ChevronDown className="dg-connect-chevron h-3.5 w-3.5 shrink-0 transition-transform duration-150" strokeWidth={1.6} />
                        </summary>
                        <div className="space-y-2 border-t border-white/[0.06] p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                            <span className="truncate">{h.command}</span>
                            <button
                              type="button"
                              onClick={() => void copyText(`snip:${h.id}`, h.snippet, `${h.name} config`)}
                              className={`shrink-0 text-[var(--dg-accent,#38bdf8)] hover:underline ${FOCUS_RING} rounded`}
                            >
                              {copiedKey === `snip:${h.id}` ? 'Copied' : 'Copy Snippet'}
                            </button>
                          </div>
                          <pre className="overflow-x-auto rounded-md border border-white/[0.06] bg-black/40 p-2.5 font-mono text-[10.5px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                            {h.snippet}
                          </pre>
                        </div>
                      </details>
                    </div>
                  )
                })}
              </div>
            </section>

            {dryRunPreview && (
              <section
                className="overflow-hidden rounded-xl border border-amber-400/25"
                style={{ backgroundColor: surfaceBg }}
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <StatusPill tone="warn" label="Dry-Run Diff" />
                    <span className="text-[12px] text-[var(--dg-fg-dim,#94a3b8)]">No local files were modified</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDryRunPreview(null)}
                    aria-label="Close dry-run preview"
                    className={`rounded-md p-1 text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>
                </div>
                <pre className="max-h-52 overflow-auto p-3.5 font-mono text-[10.5px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                  {dryRunPreview}
                </pre>
              </section>
            )}

            {/* Live Two-Way Connected Sessions */}
            <section
              data-connect-sessions-table="true"
              className="overflow-hidden rounded-xl border border-white/[0.08]"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                <h3 className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                  Connected Coding Sessions
                </h3>
                <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                  {status.sessions.length} active
                </span>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {status.sessions.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5">
                    <div className="space-y-1">
                      <div className="text-[12.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                        No live coding sessions yet
                      </div>
                      <p className="text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                        Wire any detected coding harness to stream two-way workspace context and tasks here.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleAutoWire('all', false)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] px-3 py-1.5 text-[11.5px] font-medium text-[var(--dg-fg,#f1f5f9)] transition-colors hover:bg-white/[0.09] ${FOCUS_RING}`}
                    >
                      <Plug className="h-3.5 w-3.5" strokeWidth={1.6} style={{ color: activeAccent }} />
                      <span>{liveBridge ? 'Auto-Wire Harnesses' : 'Copy Pair Command'}</span>
                    </button>
                  </div>
                ) : (
                  status.sessions.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10.5px] uppercase" style={{ color: activeAccent }}>
                            {s.harness_label || s.harness}
                          </span>
                          <span className="truncate text-[12.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                            {s.title || s.id}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                          {s.cwd || '~/dev'} · {s.source || 'awsh_unified'}
                        </div>
                      </div>
                      <StatusPill tone={s.live ? 'good' : 'muted'} label={s.live ? 'Live' : s.status || 'Ready'} />
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 3 · REMOTE MCPS (Streamable-HTTP)
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'remote_mcp' && (
          <div className="space-y-5" data-connect-panel="remote_mcp">
            {/* Quick-Fill Presets Strip */}
            <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                Quick Presets:
              </span>
              {REMOTE_MCP_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-mcp-preset={preset.id}
                  onClick={() => applyRemotePreset(preset)}
                  className={`rounded-lg border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 font-medium text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-150 hover:border-white/[0.18] hover:bg-white/[0.08] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                >
                  {preset.name}
                </button>
              ))}
            </div>

            {/* Register Remote Streamable-HTTP MCP Form */}
            <form
              onSubmit={(e) => void handleRegisterRemoteMcp(e)}
              noValidate
              className="space-y-3.5 rounded-xl border border-white/[0.08] p-4"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                    Connect Remote Streamable-HTTP MCP Server
                  </h3>
                  <p className="mt-0.5 text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                    HTTPS only · SSRF-guarded · automatically indexed into routed tool search.
                  </p>
                </div>
                {remoteUrlCheck?.ok && <StatusPill tone="good" label="Valid HTTPS" />}
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="space-y-1 text-[11px]">
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                    Connector Name
                  </span>
                  <input
                    value={mcpName}
                    onChange={(e) => setMcpName(e.target.value)}
                    placeholder="Linear, Notion, Stripe..."
                    aria-invalid={mcpTouched && Boolean(remoteFormErrors.nameError)}
                    className={`w-full rounded-lg border bg-black/35 px-3 py-2 text-[12px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] transition-colors ${FOCUS_RING} ${
                      mcpTouched && remoteFormErrors.nameError
                        ? 'border-rose-400/50'
                        : 'border-white/[0.09] focus:border-white/25'
                    }`}
                  />
                  {mcpTouched && remoteFormErrors.nameError && (
                    <span className="block text-[10.5px] text-rose-300">{remoteFormErrors.nameError}</span>
                  )}
                </label>

                <label className="space-y-1 text-[11px]">
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                    Streamable-HTTP URL
                  </span>
                  <input
                    value={mcpUrl}
                    onChange={(e) => setMcpUrl(e.target.value)}
                    placeholder="https://mcp.linear.app/mcp"
                    aria-invalid={Boolean(remoteUrlCheck && !remoteUrlCheck.ok) || (mcpTouched && Boolean(remoteFormErrors.urlError))}
                    className={`w-full rounded-lg border bg-black/35 px-3 py-2 font-mono text-[11.5px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] transition-colors ${FOCUS_RING} ${
                      (remoteUrlCheck && !remoteUrlCheck.ok) || (mcpTouched && remoteFormErrors.urlError)
                        ? 'border-rose-400/50'
                        : 'border-white/[0.09] focus:border-white/25'
                    }`}
                  />
                  {((remoteUrlCheck && !remoteUrlCheck.ok) || (mcpTouched && remoteFormErrors.urlError)) && (
                    <span className="block text-[10.5px] text-rose-300">
                      {remoteUrlCheck && !remoteUrlCheck.ok ? remoteUrlCheck.error : remoteFormErrors.urlError}
                    </span>
                  )}
                </label>

                <label className="space-y-1 text-[11px]">
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                    Auth Mode
                  </span>
                  <select
                    value={mcpAuthMode}
                    onChange={(e) => setMcpAuthMode(e.target.value as 'oauth2_pkce' | 'aither_secrets' | 'none')}
                    className={`w-full rounded-lg border border-white/[0.09] bg-black/40 px-3 py-2 text-[12px] text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  >
                    <option value="oauth2_pkce">OAuth 2.1 PKCE (Recommended)</option>
                    <option value="aither_secrets">AitherSecrets Vault Reference</option>
                    <option value="none">Public / Read-Only Endpoint</option>
                  </select>
                </label>

                <label className="space-y-1 text-[11px]">
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                    Agent Capability Envelope
                  </span>
                  <select
                    value={mcpEnvelope}
                    onChange={(e) => setMcpEnvelope(e.target.value)}
                    className={`w-full rounded-lg border border-white/[0.09] bg-black/40 px-3 py-2 text-[12px] text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  >
                    {Object.keys(AGENT_CAPABILITY_ENVELOPES).map((ag) => (
                      <option key={ag} value={ag}>
                        @{ag}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                  Read tools auto-run (≤4 hops) · Mutating tools pause for Decision Card approval
                </span>
                <button
                  type="submit"
                  data-connect-submit-remote="true"
                  disabled={busy === 'register:remote'}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12px] font-medium text-[#07080b] transition-opacity duration-150 hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                  style={{ backgroundColor: activeAccent }}
                >
                  {busy === 'register:remote' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
                  ) : (
                    <Globe className="h-3.5 w-3.5" strokeWidth={1.7} />
                  )}
                  <span>Connect Remote MCP</span>
                </button>
              </div>
            </form>

            {/* Connected MCPs Hairline Table */}
            <section
              data-connected-mcp-table="true"
              className="overflow-hidden rounded-xl border border-white/[0.08]"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                <h3 className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                  Registered Workspace MCPs
                </h3>
                <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                  {status.connected_mcps.length} total
                </span>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {status.connected_mcps.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5">
                    <div className="space-y-1">
                      <div className="text-[12.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                        No remote MCP connectors registered yet
                      </div>
                      <p className="text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                        Start with a popular preset in one click, or enter any HTTPS Streamable-HTTP MCP URL above.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {REMOTE_MCP_PRESETS.slice(0, 3).map((p) => (
                        <button
                          key={`empty-${p.id}`}
                          type="button"
                          onClick={() => applyRemotePreset(p)}
                          className={`rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[var(--dg-fg,#f1f5f9)] transition-colors hover:bg-white/[0.09] ${FOCUS_RING}`}
                        >
                          Use {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  status.connected_mcps.map((m) => (
                    <div
                      key={m.id}
                      data-connected-mcp-row={m.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">{m.name}</span>
                          <StatusPill
                            tone={m.status === 'staged' ? 'warn' : 'good'}
                            label={m.status === 'staged' ? 'Staged' : 'Active'}
                          />
                          <span className="font-mono text-[10px] uppercase text-[var(--dg-muted,#7b8ba1)]">
                            {m.transport} · @{m.agent_envelope || 'aither'}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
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
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[var(--dg-muted,#7b8ba1)] transition-colors hover:bg-rose-500/10 hover:text-rose-300 ${FOCUS_RING}`}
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
            TAB 4 · LOCAL PC & mcp.json + a30.link DEVICE PAIRING
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'local_mcp' && (
          <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]" data-connect-panel="local_mcp">
            <form
              onSubmit={(e) => void handleRegisterLocalMcpJson(e)}
              className="space-y-3 rounded-xl border border-white/[0.08] p-4"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-[13.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                    Paste Local mcp.json (stdio Servers)
                  </h3>
                  <p className="mt-0.5 text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                    Local stdio tools run confined under awrun + awwall. Raw env secret values are stripped before storage.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {parsedLocalJson && (
                    <StatusPill
                      tone={parsedLocalJson.ok ? 'good' : 'danger'}
                      label={parsedLocalJson.ok ? `Valid · ${parsedLocalJson.servers.length} server(s)` : 'Invalid JSON'}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setLocalJsonInput(SAMPLE_LOCAL_MCP_JSON)}
                    className={`rounded-md border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 font-mono text-[10.5px] text-[var(--dg-accent,#38bdf8)] transition-colors hover:bg-white/[0.07] ${FOCUS_RING}`}
                  >
                    Load Example
                  </button>
                  {localJsonInput.trim() && (
                    <button
                      type="button"
                      onClick={() => setLocalJsonInput('')}
                      className={`rounded-md px-2 py-1 font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <textarea
                rows={8}
                data-connect-mcp-json-input="true"
                value={localJsonInput}
                onChange={(e) => setLocalJsonInput(e.target.value)}
                placeholder={
                  '{\n  "mcpServers": {\n    "filesystem": { "command": "npx", "args": ["-y", "@modelcontextprotocol/server-filesystem", "~/workspace"] }\n  }\n}'
                }
                className={`w-full rounded-lg border bg-black/40 p-3 font-mono text-[11px] leading-relaxed text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] transition-colors ${FOCUS_RING} ${
                  parsedLocalJson && !parsedLocalJson.ok
                    ? 'border-rose-400/50'
                    : 'border-white/[0.09] focus:border-white/25'
                }`}
              />

              {parsedLocalJson && (
                <div className="rounded-lg border border-white/[0.07] bg-black/30 p-3 font-mono text-[10.5px]">
                  {!parsedLocalJson.ok ? (
                    <div className="flex items-center gap-2 text-rose-300">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                      <span>{parsedLocalJson.error}</span>
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.06]">
                      {parsedLocalJson.servers.map((srv) => (
                        <div
                          key={srv.name}
                          className="flex flex-wrap items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-[var(--dg-fg,#f1f5f9)]">{srv.name}</span>
                            <span className="ml-2 text-[var(--dg-muted,#7b8ba1)]">
                              {srv.transport === 'http' ? srv.url : `${srv.command} ${srv.args.join(' ')}`}
                            </span>
                          </div>
                          <span className="text-[10px] text-emerald-300/90">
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
                  type="submit"
                  data-connect-submit-local-json="true"
                  disabled={!parsedLocalJson?.ok || busy === 'register:local'}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12px] font-medium text-[#07080b] transition-opacity duration-150 hover:opacity-90 disabled:opacity-40 ${FOCUS_RING}`}
                  style={{ backgroundColor: activeAccent }}
                >
                  {busy === 'register:local' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
                  ) : (
                    <FileJson className="h-3.5 w-3.5" strokeWidth={1.7} />
                  )}
                  <span>Register Local MCPs</span>
                </button>
              </div>
            </form>

            {/* a30.link RFC 8628 Device-Code Pairing Card */}
            <section
              data-connect-device-pair="true"
              className="flex flex-col justify-between rounded-xl border border-white/[0.08] p-4"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 shrink-0" strokeWidth={1.6} style={{ color: activeAccent }} />
                  <h3 className="text-[13.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                    a30.link Device Pairing (RFC 8628)
                  </h3>
                </div>
                <p className="text-[12px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                  Pair any local workstation (<code className="font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)]">awnode</code>{' '}
                  + <code className="font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)]">awdk</code>) to workspace{' '}
                  <code className="font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)]">w/{wsSlug}</code> with zero open
                  inbound ports. Local stdio tools execute exclusively on your hardware under{' '}
                  <code className="font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)]">awrun</code> and{' '}
                  <code className="font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)]">awwall</code>.
                </p>

                <div className="space-y-2.5 border-t border-white/[0.07] pt-3 font-mono text-[10.5px]">
                  <div>
                    <div className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                      1 · Device Pair URL
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-white/[0.09] bg-black/40 px-3 py-2">
                      <span className="truncate text-[var(--dg-fg,#f1f5f9)]">{status.device_pair_url}</span>
                      <button
                        type="button"
                        onClick={() => void copyText('pair-url', status.device_pair_url, 'a30.link pair URL')}
                        className={`shrink-0 text-[var(--dg-accent,#38bdf8)] hover:underline ${FOCUS_RING} rounded`}
                      >
                        {copiedKey === 'pair-url' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-[9.5px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                      2 · Terminal One-Liner
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-white/[0.09] bg-black/40 px-3 py-2">
                      <span className="truncate text-[var(--dg-fg,#f1f5f9)]">{status.device_pair_command}</span>
                      <button
                        type="button"
                        onClick={() => void copyText('pair-cmd', status.device_pair_command, 'adk login command')}
                        className={`shrink-0 text-[var(--dg-accent,#38bdf8)] hover:underline ${FOCUS_RING} rounded`}
                      >
                        {copiedKey === 'pair-cmd' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-white/[0.07] pt-3 font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                <Shield className="h-3.5 w-3.5 shrink-0 text-emerald-300/80" strokeWidth={1.6} />
                <span>Scoped bearer token · Ed25519 awseal receipts · 0600 local store</span>
              </div>
            </section>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════
            TAB 5 · EXTERNAL AGENTS (A2A / ACP)
           ════════════════════════════════════════════════════════════════ */}
        {tab === 'external_agents' && (
          <div className="space-y-5" data-connect-panel="external_agents">
            <form
              onSubmit={(e) => void handleRegisterExternalAgent(e)}
              noValidate
              className="space-y-3.5 rounded-xl border border-white/[0.08] p-4"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13.5px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                    Register External A2A or ACP Agent
                  </h3>
                  <p className="mt-0.5 text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                    Tight capability envelope · ≤4 read hops per turn · write-gated Decision Cards.
                  </p>
                </div>
                {agentCardUrlCheck?.ok && <StatusPill tone="good" label="Valid Agent Card URL" />}
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="space-y-1 text-[11px]">
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                    Agent Name
                  </span>
                  <input
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    placeholder="partner-qa-agent"
                    aria-invalid={agentTouched && Boolean(agentFormErrors.nameError)}
                    className={`w-full rounded-lg border bg-black/35 px-3 py-2 text-[12px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] transition-colors ${FOCUS_RING} ${
                      agentTouched && agentFormErrors.nameError
                        ? 'border-rose-400/50'
                        : 'border-white/[0.09] focus:border-white/25'
                    }`}
                  />
                  {agentTouched && agentFormErrors.nameError && (
                    <span className="block text-[10.5px] text-rose-300">{agentFormErrors.nameError}</span>
                  )}
                </label>

                <label className="space-y-1 text-[11px]">
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                    Protocol
                  </span>
                  <select
                    value={agentProtocol}
                    onChange={(e) => {
                      setAgentProtocol(e.target.value as 'a2a' | 'acp')
                      setAgentTouched(false)
                    }}
                    className={`w-full rounded-lg border border-white/[0.09] bg-black/40 px-3 py-2 text-[12px] text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  >
                    <option value="a2a">A2A/1.0 (/.well-known/agent.json)</option>
                    <option value="acp">ACP Local Agent Binary</option>
                  </select>
                </label>

                {agentProtocol === 'a2a' ? (
                  <label className="space-y-1 text-[11px] sm:col-span-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                      Agent Card URL (HTTPS)
                    </span>
                    <input
                      value={agentCardUrl}
                      onChange={(e) => setAgentCardUrl(e.target.value)}
                      placeholder="https://agent.example.com/.well-known/agent.json"
                      aria-invalid={
                        Boolean(agentCardUrlCheck && !agentCardUrlCheck.ok) ||
                        (agentTouched && Boolean(agentFormErrors.endpointError))
                      }
                      className={`w-full rounded-lg border bg-black/35 px-3 py-2 font-mono text-[11.5px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] transition-colors ${FOCUS_RING} ${
                        (agentCardUrlCheck && !agentCardUrlCheck.ok) ||
                        (agentTouched && agentFormErrors.endpointError)
                          ? 'border-rose-400/50'
                          : 'border-white/[0.09] focus:border-white/25'
                      }`}
                    />
                    {((agentCardUrlCheck && !agentCardUrlCheck.ok) ||
                      (agentTouched && agentFormErrors.endpointError)) && (
                      <span className="block text-[10.5px] text-rose-300">
                        {agentCardUrlCheck && !agentCardUrlCheck.ok
                          ? agentCardUrlCheck.error
                          : agentFormErrors.endpointError}
                      </span>
                    )}
                  </label>
                ) : (
                  <label className="space-y-1 text-[11px] sm:col-span-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                      Local ACP Command
                    </span>
                    <input
                      value={agentCommand}
                      onChange={(e) => setAgentCommand(e.target.value)}
                      placeholder="acp-agent --stdio"
                      aria-invalid={agentTouched && Boolean(agentFormErrors.endpointError)}
                      className={`w-full rounded-lg border bg-black/35 px-3 py-2 font-mono text-[11.5px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] transition-colors ${FOCUS_RING} ${
                        agentTouched && agentFormErrors.endpointError
                          ? 'border-rose-400/50'
                          : 'border-white/[0.09] focus:border-white/25'
                      }`}
                    />
                    {agentTouched && agentFormErrors.endpointError && (
                      <span className="block text-[10.5px] text-rose-300">{agentFormErrors.endpointError}</span>
                    )}
                  </label>
                )}

                <label className="space-y-1 text-[11px]">
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                    Allowed Namespaces
                  </span>
                  <input
                    value={agentNamespaces}
                    onChange={(e) => setAgentNamespaces(e.target.value)}
                    placeholder="docs.*, search.*, gidora.*"
                    className={`w-full rounded-lg border border-white/[0.09] bg-black/35 px-3 py-2 font-mono text-[11.5px] text-[var(--dg-fg,#f1f5f9)] placeholder:text-[var(--dg-muted,#7b8ba1)] focus:border-white/25 ${FOCUS_RING}`}
                  />
                </label>

                <label className="space-y-1 text-[11px]">
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--dg-muted,#7b8ba1)]">
                    Max Read-Auto Hops (1..4)
                  </span>
                  <select
                    value={agentMaxHops}
                    onChange={(e) => setAgentMaxHops(Number(e.target.value))}
                    className={`w-full rounded-lg border border-white/[0.09] bg-black/40 px-3 py-2 text-[12px] text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        ≤ {n} read hops/turn (write-gated)
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex items-center justify-end pt-1">
                <button
                  type="submit"
                  data-connect-submit-agent="true"
                  disabled={busy === 'register:agent'}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12px] font-medium text-[#07080b] transition-opacity duration-150 hover:opacity-90 disabled:opacity-45 ${FOCUS_RING}`}
                  style={{ backgroundColor: activeAccent }}
                >
                  {busy === 'register:agent' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
                  ) : (
                    <Bot className="h-3.5 w-3.5" strokeWidth={1.7} />
                  )}
                  <span>Register External Agent</span>
                </button>
              </div>
            </form>

            {/* Connected External Agents Hairline Roster */}
            <section
              data-connected-agents-table="true"
              className="overflow-hidden rounded-xl border border-white/[0.08]"
              style={{ backgroundColor: surfaceBg }}
            >
              <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                <h3 className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
                  Registered External Agents
                </h3>
                <span className="font-mono text-[10.5px] tabular-nums text-[var(--dg-muted,#7b8ba1)]">
                  {status.connected_agents.length} total
                </span>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {status.connected_agents.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5">
                    <div className="space-y-1">
                      <div className="text-[12.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">
                        No external A2A or ACP agents registered yet
                      </div>
                      <p className="text-[11.5px] text-[var(--dg-muted,#7b8ba1)]">
                        Prefill a sample agent card to see how namespace envelopes and write-gating work.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAgentProtocol('a2a')
                        setAgentName('partner-qa-agent')
                        setAgentCardUrl('https://agents.aitherium.com/.well-known/agent.json')
                        setAgentNamespaces('docs.*, search.*')
                        setAgentMaxHops(4)
                        setAgentTouched(false)
                      }}
                      className={`shrink-0 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-[11.5px] font-medium text-[var(--dg-fg,#f1f5f9)] transition-colors hover:bg-white/[0.09] ${FOCUS_RING}`}
                    >
                      Fill A2A Example
                    </button>
                  </div>
                ) : (
                  status.connected_agents.map((ag) => (
                    <div
                      key={ag.id}
                      data-connected-agent-row={ag.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">{ag.name}</span>
                          <StatusPill
                            tone={ag.status === 'staged' ? 'warn' : 'good'}
                            label={ag.protocol.toUpperCase()}
                          />
                          <span className="font-mono text-[10px] text-[var(--dg-muted,#7b8ba1)]">
                            ≤{ag.max_read_hops} hops · write-gated
                          </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)]">
                          {ag.agent_card_url || ag.command} · [{ag.allowed_namespaces.join(', ')}]
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy === `rm:agent:${ag.id}`}
                        onClick={() => void handleRemove('agent', ag.id)}
                        aria-label={`Remove ${ag.name}`}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-mono text-[10.5px] text-[var(--dg-muted,#7b8ba1)] transition-colors hover:bg-rose-500/10 hover:text-rose-300 ${FOCUS_RING}`}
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
