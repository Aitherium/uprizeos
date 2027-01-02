'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   SOVEREIGN TRINITY CLIENT — openaw.org · opencopilot.dev · a30.sh / AitherSearch

   Unified, SSR- and static-host-safe client & status model for the 3 native
   Aitherium / UprizeOS pillars:
     1. openaw.org      — Identity, App Store, Spaces & AitherOne Workspace sync
     2. opencopilot.dev — Sovereign Fusion / BYOK Coding & PR Verification lanes
     3. a30.sh / local AitherSearch — Local-first search + 5-Specialist A2A
        Engine (Plutus · Themis · Lyra · Hera · Vera)

   Design & Safety Guarantees:
     • Zero unsolicited 127.0.0.1 / localhost probing on public static hosts
       (uprize.aitherium.com, fairies.space, *.github.io, etc.)
     • Visibility-aware polling & in-flight deduplication via perf-budget.ts
     • Automatic sensitive-secret scrubbing before any cloud egress
     • Plain-English human copy (zero raw :port spam, calm idle/ready labels, Aither spelling)
   ═══════════════════════════════════════════════════════════════════════════ */

import { useEffect, useState } from 'react'
import {
  CoalescedAsyncCache,
  scheduleVisibilityAwareInterval,
  type VisibilityIntervalHandle,
} from '@/lib/perf-budget'
import { scrubSensitiveText } from '@/lib/context-envelope'
import { hasLocalNodeOptIn, isLoopbackHostname } from '@/lib/local-node-optin'
import {
  CANONICAL_ECOSYSTEM_APPS,
  type EcosystemAppItem,
} from '@/lib/ecosystem-apps'
import {
  formatOpenawSourceHost,
  getOpenawContext,
  openawFetch,
  searchOpenawLive,
} from '@/components/uprize/openaw-cloud-bridge'
import { isPlatformBridgeAvailable, searchUnified } from '@/components/uprize/platform-bridge'
import { isStaticOnlyHost } from '@/components/uprize/static-client-fallback'

export const SOVEREIGN_TRINITY_ORIGINS = {
  openaw: 'https://www.openaw.org',
  opencopilot: 'https://opencopilot.dev',
  a30: 'https://a30.sh',
} as const

export type TrinityPillarId = 'openaw' | 'opencopilot' | 'a30'
export type TrinityEngineId = 'aither_local' | 'openaw' | 'opencopilot' | 'a30'
export type A30SpecialistId = 'auto' | 'plutus' | 'themis' | 'lyra' | 'hera' | 'vera'
export type A30ConcreteSpecialistId = Exclude<A30SpecialistId, 'auto'>
export type OpenCopilotLaneId = 'sovereign' | 'balanced' | 'byok-starter' | 'max' | 'pr-verify'
export type TrinityHealthState = 'live' | 'local' | 'ready' | 'offline'

/** Canonical 4-tier progressive OS ladder ids (mirrors OsTierId). */
export type SovereignOsTierId = 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'

export interface SovereignTierCapabilities {
  /** Canonical tier id ('hearth' | 'aitheros' | 'uprizeos' | 'fairies'). */
  id: SovereignOsTierId
  /** Progressive ladder rank (1 = HearthOS, 2 = AitherOS, 3 = UprizeOS, 4 = Fairies). */
  rank: 1 | 2 | 3 | 4
  /** Human-readable OS tier name. */
  name: string
  /** Concise capability summary. */
  tagline: string
  /** Primary accent hex for this tier. */
  accent: string
  /** Accepted aliases for normalizeSovereignTier(). */
  aliases: readonly string[]
  /** Tier 1+: Hearth (openaw.org) identity, App Store, Spaces & AitherOne sync. */
  hearth: boolean
  /** Tier 1+: Local-first AitherSearch ($0 local + calm cited search answers). */
  aitherSearch: boolean
  /** Tier 2+: opencopilot.dev Fusion / BYOK coding & PR verification lanes. */
  openCopilot: boolean
  /** Tier 3+: Hydra Business Suite (10-Headed Hydra, OccupySaaS, WorkOS, A2A/MCP Studio). */
  hydraBusiness: boolean
  /** Tier 3+: a30.sh 5-Specialist Business/Law/Markets/Research Workforce (Plutus · Themis · Lyra · Hera · Vera). */
  a30Specialists: boolean
  /** Tier 4: Fairies Cluster, Beadspace, NeuralNet Universe L0-L12, Research Software / HPC / 1M-Particle WebGL2. */
  fairiesHpc: boolean
  /** Tier 4: Everything unlocked with zero tier gates. */
  allUnlocked: boolean
  /** Enabled Sovereign Trinity pillar ids for this tier. */
  enabledPillars: readonly TrinityPillarId[]
  /** Enabled Copilot/Brain engine ids for this tier. */
  enabledEngines: readonly TrinityEngineId[]
  /** Allowed BasicWindowId values in UprizeBasicWindowHost for this tier. */
  allowedBasicWindows: readonly string[]
  /** Next progressive tier on the 4-tier ladder (null on Fairies). */
  nextTier: SovereignOsTierId | null
}

export const SOVEREIGN_TIER_ORDER: readonly SovereignOsTierId[] = [
  'hearth',
  'aitheros',
  'uprizeos',
  'fairies',
] as const

export const SOVEREIGN_TIER_MATRIX: Readonly<Record<SovereignOsTierId, SovereignTierCapabilities>> = {
  hearth: {
    id: 'hearth',
    rank: 1,
    name: 'HearthOS',
    tagline: 'Hearth (openaw.org) + local AitherSearch for calm personal & family computing',
    accent: '#f5a642',
    aliases: ['hearth', 'hearthos', 'homeos', 'home', 'personal', 'family', 'tier1', '1'],
    hearth: true,
    aitherSearch: true,
    openCopilot: false,
    hydraBusiness: false,
    a30Specialists: false,
    fairiesHpc: false,
    allUnlocked: false,
    enabledPillars: ['openaw'],
    enabledEngines: ['aither_local', 'openaw'],
    allowedBasicWindows: ['browser', 'files', 'settings', 'openaw', 'proton'],
    nextTier: 'aitheros',
  },
  aitheros: {
    id: 'aitheros',
    rank: 2,
    name: 'AitherOS',
    tagline: 'HearthOS + native awcode + awcopilot (openCopilot.dev) Fusion & BYOK coding and PR verification',
    accent: '#38bdf8',
    aliases: ['aitheros', 'aither', 'developer', 'dev', 'pro', 'tier2', '2'],
    hearth: true,
    aitherSearch: true,
    openCopilot: true,
    hydraBusiness: false,
    a30Specialists: false,
    fairiesHpc: false,
    allUnlocked: false,
    enabledPillars: ['openaw', 'opencopilot'],
    enabledEngines: ['aither_local', 'openaw', 'opencopilot'],
    allowedBasicWindows: [
      'browser',
      'files',
      'settings',
      'openaw',
      'proton',
      'terminal',
      'connect_workspace',
      'zeroauthy',
    ],
    nextTier: 'uprizeos',
  },
  uprizeos: {
    id: 'uprizeos',
    rank: 3,
    name: 'UprizeOS',
    tagline: 'AitherOS + Hydra Business Suite, OccupySaaS, WorkOS & a30.sh 5-Specialist Workforce',
    accent: '#a78bfa',
    aliases: ['uprizeos', 'uprize', 'business', 'hydra', 'enterprise', 'workos', 'tier3', '3'],
    hearth: true,
    aitherSearch: true,
    openCopilot: true,
    hydraBusiness: true,
    a30Specialists: true,
    fairiesHpc: false,
    allUnlocked: false,
    enabledPillars: ['openaw', 'opencopilot', 'a30'],
    enabledEngines: ['aither_local', 'openaw', 'opencopilot', 'a30'],
    allowedBasicWindows: [
      'browser',
      'files',
      'settings',
      'openaw',
      'proton',
      'terminal',
      'connect_workspace',
      'zeroauthy',
      'occupysaas',
      'workos',
      'salescompel',
      'a2a_studio',
      'server_manager',
    ],
    nextTier: 'fairies',
  },
  fairies: {
    id: 'fairies',
    rank: 4,
    name: 'Fairies',
    tagline: 'All tiers + Fairies Cluster, Beadspace, NeuralNet Universe L0–L12 & Research HPC unlocked',
    accent: '#34d399',
    aliases: ['fairies', 'hpc', 'research', 'cluster', 'supercomputer', 'all', 'tier4', '4'],
    hearth: true,
    aitherSearch: true,
    openCopilot: true,
    hydraBusiness: true,
    a30Specialists: true,
    fairiesHpc: true,
    allUnlocked: true,
    enabledPillars: ['openaw', 'opencopilot', 'a30'],
    enabledEngines: ['aither_local', 'openaw', 'opencopilot', 'a30'],
    allowedBasicWindows: [
      'browser',
      'files',
      'settings',
      'openaw',
      'proton',
      'terminal',
      'connect_workspace',
      'zeroauthy',
      'occupysaas',
      'workos',
      'salescompel',
      'a2a_studio',
      'server_manager',
      'platform_command',
    ],
    nextTier: null,
  },
} as const

/** Normalize any tier alias ('homeos', 'hearth', 'aitheros', 'uprize', 'uprizeos', 'fairies') into a canonical SovereignOsTierId. */
export function normalizeSovereignTier(
  tier?: string | null,
  fallback: SovereignOsTierId = 'hearth',
): SovereignOsTierId {
  const norm = String(tier || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '')
  if (!norm) return fallback
  for (const id of SOVEREIGN_TIER_ORDER) {
    const entry = SOVEREIGN_TIER_MATRIX[id]
    if (entry.id === norm || entry.aliases.includes(norm)) {
      return id
    }
  }
  return fallback
}

/** Return the canonical 4-tier capability specification for any OS tier or alias. */
export function getTierCapabilities(
  tier?: string | null,
  fallback: SovereignOsTierId = 'hearth',
): SovereignTierCapabilities {
  return SOVEREIGN_TIER_MATRIX[normalizeSovereignTier(tier, fallback)]
}

/**
 * SSR-safe reader for the active browser `<html data-os-tier="...">` attribute set by uprize-os-app.
 * Returns `null` during SSR or whenever `data-os-tier` is unset/unrecognized.
 */
export function readDocumentSovereignTierOrNull(): SovereignOsTierId | null {
  if (typeof document === 'undefined') return null
  const root = document.documentElement
  const raw = root?.dataset?.osTier || root?.getAttribute?.('data-os-tier') || ''
  const norm = String(raw)
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '')
  if (!norm) return null
  for (const id of SOVEREIGN_TIER_ORDER) {
    const entry = SOVEREIGN_TIER_MATRIX[id]
    if (entry.id === norm || entry.aliases.includes(norm)) return id
  }
  return null
}

/**
 * SSR-safe reader for the live document OS tier with deterministic fallback.
 */
export function readDocumentSovereignTier(
  fallback: SovereignOsTierId = 'hearth',
): SovereignOsTierId {
  return readDocumentSovereignTierOrNull() ?? fallback
}

/**
 * React hook resolving the active Sovereign OS tier:
 *  - When `explicitTier` is provided, returns it deterministically (SSR + tests).
 *  - Otherwise reads & observes `<html data-os-tier>` via MutationObserver with zero polling.
 */
export function useResolvedSovereignTier(
  explicitTier?: string | null,
  fallback: SovereignOsTierId = 'hearth',
): SovereignOsTierId {
  const hasExplicit = Boolean(explicitTier && String(explicitTier).trim())
  const [docTier, setDocTier] = useState<SovereignOsTierId>(() =>
    hasExplicit ? normalizeSovereignTier(explicitTier, fallback) : readDocumentSovereignTier(fallback),
  )

  useEffect(() => {
    if (hasExplicit || typeof document === 'undefined') return
    const sync = () => {
      const next = readDocumentSovereignTier(fallback)
      setDocTier((prev) => (prev === next ? prev : next))
    }
    sync()
    const root = document.documentElement
    if (!root || typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ['data-os-tier'] })
    return () => observer.disconnect()
  }, [hasExplicit, fallback])

  return hasExplicit ? normalizeSovereignTier(explicitTier, fallback) : docTier
}

/** Returns true when a BasicWindowId is allowed in the given OS tier (Fairies unlocks all). */
export function isBasicWindowAllowedInTier(windowId: string, tier?: string | null): boolean {
  const caps = getTierCapabilities(tier, 'uprizeos')
  if (caps.allUnlocked) return true
  return caps.allowedBasicWindows.includes(String(windowId || '').trim().toLowerCase())
}

const HEARTH_EXCLUDED_APP_SLUGS = new Set([
  'business-desk',
  'salescompel',
  'zeroauthy',
  'mesh-beam',
  'awsh',
  'aithersense',
  'aitheraeon',
  'opencopilot',
])

/** Filter an ecosystem app list cleanly by progressive OS tier (never leaking dev/business/HPC apps into HearthOS). */
export function filterEcosystemAppsForTier(
  apps: readonly EcosystemAppItem[],
  tier?: string | null,
): EcosystemAppItem[] {
  const caps = getTierCapabilities(tier, 'hearth')
  if (caps.allUnlocked) return [...apps]
  return apps.filter((app) => {
    const slug = String(app.slug || '').toLowerCase()
    const cat = String(app.category || '').toLowerCase()
    if (caps.id === 'hearth') {
      if (HEARTH_EXCLUDED_APP_SLUGS.has(slug)) return false
      if (cat === 'occupysaas' || cat === 'developer' || cat === 'operations' || cat === 'enterprise' || cat === 'hpc') {
        return false
      }
    }
    if (!caps.hydraBusiness && (cat === 'occupysaas' || cat === 'enterprise')) {
      return false
    }
    if (!caps.fairiesHpc && (cat === 'hpc' || cat === 'cluster')) {
      return false
    }
    if (app.tiers && app.tiers.length > 0 && !app.tiers.includes(caps.id)) {
      return false
    }
    return true
  })
}

export interface A30SpecialistMeta {
  id: A30ConcreteSpecialistId
  name: string
  role: string
  domain: string
  accent: string
  hint: string
  samplePrompt: string
}

export const A30_SPECIALISTS: readonly A30SpecialistMeta[] = [
  {
    id: 'plutus',
    name: 'Plutus',
    role: 'Treasury & Markets',
    domain: 'Finance, pricing & runway analysis',
    accent: '#f5a642',
    hint: 'Budgets, unit economics, market comps & ROI',
    samplePrompt: 'Compare cloud GPU vs local workstation TCO over 24 months',
  },
  {
    id: 'themis',
    name: 'Themis',
    role: 'Policy & Compliance',
    domain: 'Governance, security & contracts',
    accent: '#38bdf8',
    hint: 'SOC2 controls, licensing, privacy & audit policy',
    samplePrompt: 'Summarize key SOC2 Type II controls for local-first AI apps',
  },
  {
    id: 'lyra',
    name: 'Lyra',
    role: 'Cited Research',
    domain: 'Deep synthesis & knowledge graph',
    accent: '#a78bfa',
    hint: 'Multi-source research briefs & primary citations',
    samplePrompt: 'What shipped in open-weights AI models and runtimes this week?',
  },
  {
    id: 'hera',
    name: 'Hera',
    role: 'Live Signals & Wire',
    domain: 'Real-time newsroom & ecosystem briefs',
    accent: '#34d399',
    hint: 'Breaking releases, status monitoring & daily briefs',
    samplePrompt: 'Give a crisp morning briefing on open-source AI infrastructure releases',
  },
  {
    id: 'vera',
    name: 'Vera',
    role: 'Specs & Editorial',
    domain: 'Technical architecture & documentation',
    accent: '#60a5fa',
    hint: 'RFC drafts, release notes, changelogs & docs review',
    samplePrompt: 'Draft a concise architecture RFC template for an A2A tool bridge',
  },
] as const

export interface OpenCopilotLaneMeta {
  id: OpenCopilotLaneId
  label: string
  tier: string
  summary: string
  costHint: string
}

export const OPENCOPILOT_LANES: readonly OpenCopilotLaneMeta[] = [
  {
    id: 'sovereign',
    label: 'Sovereign Local',
    tier: 'Local First',
    summary: 'Runs on your local AitherZeal workstation with zero cloud egress.',
    costHint: '$0 local',
  },
  {
    id: 'balanced',
    label: 'Fusion Balanced',
    tier: 'Hybrid',
    summary: 'Pairs local fast edits with cited cloud review only when needed.',
    costHint: 'Local + Burst',
  },
  {
    id: 'byok-starter',
    label: 'BYOK Coding',
    tier: 'Bring Your Key',
    summary: 'Direct coding & diff synthesis through your own provider credentials.',
    costHint: 'BYOK',
  },
  {
    id: 'pr-verify',
    label: 'PR Verification',
    tier: 'Audit Gate',
    summary: 'Runs diff hygiene, security checks, and test-gap review before merge.',
    costHint: 'Fail-Closed',
  },
  {
    id: 'max',
    label: 'Deep Refactor',
    tier: 'Multi-File',
    summary: 'Extended-context architecture planning and cross-module verification.',
    costHint: 'High Context',
  },
] as const

export interface TrinityPillarMeta {
  id: TrinityPillarId
  name: string
  shortLabel: string
  domain: string
  tagline: string
  accent: string
  primaryUrl: string
  capabilities: readonly string[]
}

export const SOVEREIGN_TRINITY_PILLARS: readonly TrinityPillarMeta[] = [
  {
    id: 'openaw',
    name: 'openAW Commons',
    shortLabel: 'openAW',
    domain: 'openaw.org',
    tagline: 'Identity, App Store, Spaces & AitherOne workspace sync',
    accent: '#f5a642',
    primaryUrl: 'https://www.openaw.org',
    capabilities: ['Workspace Identity', 'App Store & Installs', 'AitherOne Docs Sync'],
  },
  {
    id: 'opencopilot',
    name: 'openCopilot',
    shortLabel: 'openCopilot',
    domain: 'opencopilot.dev',
    tagline: 'Sovereign Fusion & BYOK coding and PR verification copilot',
    accent: '#38bdf8',
    primaryUrl: 'https://opencopilot.dev',
    capabilities: ['Fusion & BYOK Lanes', 'PR Diff Verification', 'Local-First Coding'],
  },
  {
    id: 'a30',
    name: 'a30.sh · AitherSearch',
    shortLabel: 'a30.sh',
    domain: 'a30.sh',
    tagline: 'Local-first AitherSearch + 5-Specialist A2A engine',
    accent: '#a78bfa',
    primaryUrl: 'https://a30.sh',
    capabilities: ['Local AitherSearch', '5-Specialist A2A', 'Cited Answers'],
  },
] as const

export interface TrinityPillarStatus {
  id: TrinityPillarId
  name: string
  domain: string
  state: TrinityHealthState
  label: string
  detail: string
  source: 'local_bridge' | 'cloud' | 'static_ready' | 'offline'
  latencyMs?: number
  workspaceSlug?: string
  checkedAt: number
}

export interface SovereignTrinitySnapshot {
  openaw: TrinityPillarStatus
  opencopilot: TrinityPillarStatus
  a30: TrinityPillarStatus
  localBridgeAvailable: boolean
  checkedAt: number
}

export interface TrinityCitation {
  title: string
  url: string
  snippet: string
  source?: string
}

export interface TrinityAnswerResult {
  ok: boolean
  engine: TrinityEngineId
  specialist?: A30ConcreteSpecialistId
  specialistName?: string
  lane?: OpenCopilotLaneId
  answer: string
  citations: TrinityCitation[]
  routeLabel: string
  source: 'local_aithersearch' | 'a30_a2a' | 'openaw_api' | 'opencopilot' | 'offline'
  latencyMs?: number
  error?: string
}

/** Deterministic keyword router selecting the best a30.sh specialist for a user query. */
export function inferA30Specialist(query: string): A30ConcreteSpecialistId {
  const q = String(query || '').toLowerCase()
  if (/(budget|finance|pricing|cost|tco|roi|runway|revenue|treasury|market|tax|margin|valuation|arr|mrr)/.test(q)) {
    return 'plutus'
  }
  if (/(policy|compliance|soc2|gdpr|hipaa|legal|contract|license|audit|security|governance|privacy|rbac|iam)/.test(q)) {
    return 'themis'
  }
  if (/(news|today|breaking|briefing|headline|wire|released|shipped|status|outage|announcement|this week)/.test(q)) {
    return 'hera'
  }
  if (/(rfc|spec|architecture|documentation|readme|changelog|editorial|draft|markdown|guide|outline|write)/.test(q)) {
    return 'vera'
  }
  return 'lyra'
}

export function getA30SpecialistMeta(id: A30SpecialistId | string): A30SpecialistMeta {
  const norm = String(id || '').trim().toLowerCase()
  return A30_SPECIALISTS.find((s) => s.id === norm) || A30_SPECIALISTS[2]
}

/**
 * Strict static-host loopback guard:
 * Returns true ONLY when running inside a native local desktop bridge (`:47940`)
 * or when explicitly opted in on a loopback host. Public static hosts
 * (`uprize.aitherium.com`, `fairies.space`, `*.github.io`, etc.) ALWAYS return false.
 */
export function canProbeLocalTrinity(opts?: { allowLoopback?: boolean }): boolean {
  if (typeof window === 'undefined') return false
  if (isStaticOnlyHost()) return false
  if (isPlatformBridgeAvailable()) return true
  if (opts?.allowLoopback && isLoopbackHostname() && hasLocalNodeOptIn()) return true
  return false
}

function normalizeCitations(
  raw: Array<{
    title?: unknown
    name?: unknown
    url?: unknown
    href?: unknown
    snippet?: unknown
    description?: unknown
    summary?: unknown
    text?: unknown
    source?: unknown
    provider?: unknown
  }>,
): TrinityCitation[] {
  const seen = new Set<string>()
  const out: TrinityCitation[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const url = String(item.url || item.href || '').trim()
    const title = String(item.title || item.name || url || 'Source').trim()
    const snippet = String(item.snippet || item.description || item.summary || item.text || '').trim()
    if (!title && !url && !snippet) continue
    const key = (url || `${title}:${snippet.slice(0, 48)}`).toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push({
      title,
      url,
      snippet,
      source: String(item.source || item.provider || formatOpenawSourceHost(url) || '').trim() || undefined,
    })
  }
  return out
}

const statusCachesByFetch = new WeakMap<typeof fetch, CoalescedAsyncCache<SovereignTrinitySnapshot>>()
let fallbackStatusCache = new CoalescedAsyncCache<SovereignTrinitySnapshot>({
  maxEntries: 16,
  defaultTtlMs: 15_000,
  offlineBaseCooldownMs: 10_000,
  offlineMaxCooldownMs: 60_000,
})

function getStatusCache(): CoalescedAsyncCache<SovereignTrinitySnapshot> {
  if (typeof globalThis.fetch === 'function') {
    let cache = statusCachesByFetch.get(globalThis.fetch)
    if (!cache) {
      cache = new CoalescedAsyncCache<SovereignTrinitySnapshot>({
        maxEntries: 16,
        defaultTtlMs: 15_000,
        offlineBaseCooldownMs: 10_000,
        offlineMaxCooldownMs: 60_000,
      })
      statusCachesByFetch.set(globalThis.fetch, cache)
    }
    return cache
  }
  return fallbackStatusCache
}

export function resetSovereignTrinityCache(): void {
  fallbackStatusCache = new CoalescedAsyncCache<SovereignTrinitySnapshot>({
    maxEntries: 16,
    defaultTtlMs: 15_000,
    offlineBaseCooldownMs: 10_000,
    offlineMaxCooldownMs: 60_000,
  })
  if (typeof globalThis.fetch === 'function') {
    statusCachesByFetch.delete(globalThis.fetch)
  }
}

export function getInitialSovereignTrinitySnapshot(): SovereignTrinitySnapshot {
  const now = Date.now()
  const slug = getOpenawContext().slug || 'aitherium'
  const localAvail = canProbeLocalTrinity()
  return {
    openaw: {
      id: 'openaw',
      name: 'openAW Commons',
      domain: 'openaw.org',
      state: 'ready',
      label: `s/${slug}`,
      detail: 'Workspace identity, App Store & AitherOne sync ready',
      source: 'static_ready',
      workspaceSlug: slug,
      checkedAt: now,
    },
    opencopilot: {
      id: 'opencopilot',
      name: 'openCopilot',
      domain: 'opencopilot.dev',
      state: localAvail ? 'local' : 'ready',
      label: localAvail ? 'Local Fusion' : 'Fusion Ready',
      detail: 'Sovereign Fusion & BYOK coding and PR verification lanes',
      source: localAvail ? 'local_bridge' : 'static_ready',
      checkedAt: now,
    },
    a30: {
      id: 'a30',
      name: 'a30.sh · AitherSearch',
      domain: 'a30.sh',
      state: localAvail ? 'local' : 'ready',
      label: localAvail ? 'Local + 5 Specialists' : '5 Specialists',
      detail: 'Local-first search with Plutus, Themis, Lyra, Hera & Vera',
      source: localAvail ? 'local_bridge' : 'static_ready',
      checkedAt: now,
    },
    localBridgeAvailable: localAvail,
    checkedAt: now,
  }
}

/**
 * Fetch unified status for openAW, openCopilot, and a30.sh / AitherSearch.
 * Uses CoalescedAsyncCache (in-flight dedupe + 15s TTL + offline cooldown)
 * and NEVER probes localhost on public static hosts.
 */
export async function fetchSovereignTrinityStatus(opts?: {
  force?: boolean
  allowLoopback?: boolean
}): Promise<SovereignTrinitySnapshot> {
  const slug = getOpenawContext().slug || 'aitherium'
  const localAllowed = canProbeLocalTrinity({ allowLoopback: opts?.allowLoopback })
  const cacheKey = `trinity:${slug}:${localAllowed ? 'local' : 'web'}`
  const cache = getStatusCache()

  return cache.run(
    cacheKey,
    async () => {
      const now = Date.now()
      const baseline = getInitialSovereignTrinitySnapshot()

      // 1. Local AitherSearch + a30 bridge health ONLY when native local bridge is permitted
      let a30Status: TrinityPillarStatus = baseline.a30
      let copilotStatus: TrinityPillarStatus = baseline.opencopilot
      if (localAllowed && typeof fetch === 'function') {
        const t0 = Date.now()
        try {
          const res = await fetch('/api/aithersearch/health', {
            method: 'GET',
            cache: 'no-store',
            signal: AbortSignal.timeout(2500),
          })
          const ctype = (res.headers.get('content-type') || '').toLowerCase()
          if (res.ok && ctype.includes('application/json')) {
            const doc = (await res.json().catch(() => null)) as {
              ok?: boolean
              local_online?: boolean
              a30_ready?: boolean
              specialists?: string[]
            } | null
            const localUp =
              typeof doc?.local_online === 'boolean' ? doc.local_online : Boolean(doc?.ok)
            a30Status = {
              id: 'a30',
              name: 'a30.sh · AitherSearch',
              domain: 'a30.sh',
              state: localUp ? 'local' : 'ready',
              label: localUp ? 'Local Search Live' : '5 Specialists Ready',
              detail: localUp
                ? 'Local AitherSearch connected with 5-specialist a30.sh escalation'
                : 'Cloud 5-specialist A2A engine ready (local search idle)',
              source: localUp ? 'local_bridge' : 'cloud',
              latencyMs: Math.max(1, Date.now() - t0),
              checkedAt: Date.now(),
            }
          }
        } catch {
          a30Status = {
            ...baseline.a30,
            state: 'ready',
            label: '5 Specialists',
            detail: 'a30.sh cloud 5-specialist A2A engine ready',
            source: 'static_ready',
          }
        }

        try {
          let cRes = await fetch('/api/opencopilot/status', {
            method: 'GET',
            cache: 'no-store',
            signal: AbortSignal.timeout(2500),
          })
          if (!cRes.ok) {
            cRes = await fetch('/api/backends/status', {
              method: 'GET',
              cache: 'no-store',
              signal: AbortSignal.timeout(2500),
            })
          }
          const ctype = (cRes.headers.get('content-type') || '').toLowerCase()
          if (cRes.ok && ctype.includes('application/json')) {
            const cDoc = (await cRes.json().catch(() => null)) as {
              ok?: boolean
              active_lane?: string
              lane?: string
              tier_allowed?: boolean
            } | null
            if (cDoc?.ok && cDoc?.tier_allowed !== false) {
              const activeLane = cDoc.active_lane || cDoc.lane
              copilotStatus = {
                id: 'opencopilot',
                name: 'openCopilot',
                domain: 'opencopilot.dev',
                state: 'live',
                label: activeLane ? `Lane · ${activeLane}` : 'Sovereign Fusion Live',
                detail: 'Local Fusion & BYOK coding lanes active on this workstation',
                source: 'local_bridge',
                checkedAt: Date.now(),
              }
            }
          }
        } catch {
          /* keep baseline ready state */
        }
      }

      // 2. openAW Commons workspace sync status (always safe HTTPS / parent-iframe relay)
      let openawStatus: TrinityPillarStatus = baseline.openaw
      const tAw = Date.now()
      try {
        const wsRes = await openawFetch<{ workspaces?: Array<{ slug?: string }>; projects?: Array<{ slug?: string }> }>(
          '/api/workspaces?limit=4',
          { timeoutMs: 3500 },
        )
        if (wsRes.ok) {
          const list = wsRes.data.workspaces || wsRes.data.projects || []
          openawStatus = {
            id: 'openaw',
            name: 'openAW Commons',
            domain: 'openaw.org',
            state: 'live',
            label: `Live · s/${slug}`,
            detail:
              list.length > 0
                ? `${list.length} synced workspace${list.length === 1 ? '' : 's'} · App Store & AitherOne ready`
                : `Workspace s/${slug} connected to openAW Commons`,
            source: 'cloud',
            latencyMs: Math.max(1, Date.now() - tAw),
            workspaceSlug: slug,
            checkedAt: Date.now(),
          }
        }
      } catch {
        /* keep calm static_ready state */
      }

      return {
        openaw: openawStatus,
        opencopilot: copilotStatus,
        a30: a30Status,
        localBridgeAvailable: localAllowed,
        checkedAt: now,
      }
    },
    {
      force: opts?.force,
      ttlMs: 15_000,
      offlineFallback: getInitialSovereignTrinitySnapshot,
    },
  )
}

/** Visibility-aware status poller (pauses automatically when tab/shell is hidden). */
export function startTrinityStatusPoller(
  onUpdate: (snapshot: SovereignTrinitySnapshot) => void,
  opts?: { intervalMs?: number; allowLoopback?: boolean },
): VisibilityIntervalHandle {
  return scheduleVisibilityAwareInterval(
    async () => {
      const snap = await fetchSovereignTrinityStatus({ allowLoopback: opts?.allowLoopback })
      onUpdate(snap)
      return snap.openaw.state === 'live' || snap.a30.state === 'local'
    },
    {
      intervalMs: Math.max(10_000, opts?.intervalMs ?? 30_000),
      hiddenMode: 'pause',
      preventOverlap: true,
      backoffOnError: true,
      immediate: true,
    },
  )
}

/**
 * Local-first AitherSearch + seamless a30.sh 5-Specialist A2A query router.
 * Scrubs secrets before any cloud egress and never probes localhost on public static hosts.
 */
export async function askAitherSearchOrA30(
  rawQuery: string,
  opts?: {
    specialist?: A30SpecialistId
    mode?: 'quick' | 'deep' | 'recall'
    preferCloudA30?: boolean
    allowLoopback?: boolean
    tier?: SovereignOsTierId | string
  },
): Promise<TrinityAnswerResult> {
  const scrubbed = scrubSensitiveText(String(rawQuery || '').trim(), 800).text
  const tierCaps = opts?.tier ? getTierCapabilities(opts.tier, 'uprizeos') : null
  const specialistsUnlocked = tierCaps ? tierCaps.a30Specialists : true
  const resolvedSpecialist: A30ConcreteSpecialistId =
    specialistsUnlocked && opts?.specialist && opts.specialist !== 'auto'
      ? opts.specialist
      : inferA30Specialist(scrubbed)
  const specMeta = getA30SpecialistMeta(resolvedSpecialist)

  if (!scrubbed) {
    return {
      ok: false,
      engine: 'a30',
      specialist: resolvedSpecialist,
      specialistName: specialistsUnlocked ? specMeta.name : 'AitherSearch',
      answer: '',
      citations: [],
      routeLabel: specialistsUnlocked ? `${specMeta.name} · a30.sh` : 'AitherSearch',
      source: 'offline',
      error: specialistsUnlocked
        ? 'Enter a question to search AitherSearch or ask an a30.sh specialist.'
        : 'Enter a question to search with AitherSearch.',
    }
  }

  const startedAt = Date.now()
  const localAllowed = canProbeLocalTrinity({ allowLoopback: opts?.allowLoopback })

  // 1. Local-first AitherSearch via native desktop bridge (:47940 -> AitherSearch :8114)
  if (localAllowed && !opts?.preferCloudA30 && typeof fetch === 'function') {
    const endpoint =
      specialistsUnlocked && opts?.specialist && opts.specialist !== 'auto'
        ? '/api/a30/ask'
        : '/api/aithersearch/ask'
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          query: scrubbed,
          specialist: specialistsUnlocked ? resolvedSpecialist : 'auto',
          mode: opts?.mode || 'quick',
          tier: tierCaps?.id,
        }),
        signal: AbortSignal.timeout(12_000),
      })
      const ctype = (res.headers.get('content-type') || '').toLowerCase()
      if (res.ok && ctype.includes('application/json')) {
        const doc = (await res.json().catch(() => null)) as {
          ok?: boolean
          answer?: string
          summary?: string
          text?: string
          specialist?: string
          results?: Array<Record<string, unknown>>
          citations?: Array<Record<string, unknown>>
          sources?: Array<Record<string, unknown>>
        } | null
        const answer = String(doc?.answer || doc?.summary || doc?.text || '').trim()
        const citations = normalizeCitations(
          (Array.isArray(doc?.citations) && doc.citations) ||
            (Array.isArray(doc?.sources) && doc.sources) ||
            (Array.isArray(doc?.results) && doc.results) ||
            [],
        )
        if (doc?.ok !== false && (answer || citations.length > 0)) {
          return {
            ok: true,
            engine: 'a30',
            specialist: resolvedSpecialist,
            specialistName: specialistsUnlocked ? specMeta.name : 'AitherSearch',
            answer: answer || `Found ${citations.length} local AitherSearch matches.`,
            citations,
            routeLabel: specialistsUnlocked ? `AitherSearch Local · ${specMeta.name}` : 'AitherSearch Local',
            source: 'local_aithersearch',
            latencyMs: Math.max(1, Date.now() - startedAt),
          }
        }
      }
    } catch {
      /* continue to platform unified search / cloud a30 escalation */
    }

    // Fallback to existing M4B unified local search endpoint on :47940
    try {
      const uni = await searchUnified(scrubbed, ['personal', 'company'], ['nexus', 'awm', 'web'], 8)
      const hits = uni.data?.results || []
      if (uni.ok && hits.length > 0) {
        const citations = normalizeCitations(hits)
        return {
          ok: true,
          engine: 'a30',
          specialist: resolvedSpecialist,
          specialistName: specialistsUnlocked ? specMeta.name : 'AitherSearch',
          answer: specialistsUnlocked
            ? `${specMeta.name} gathered ${citations.length} grounded result${citations.length === 1 ? '' : 's'} from local AitherSearch.`
            : `Found ${citations.length} grounded result${citations.length === 1 ? '' : 's'} from local AitherSearch.`,
          citations,
          routeLabel: specialistsUnlocked ? `AitherSearch Unified · ${specMeta.name}` : 'AitherSearch Local',
          source: 'local_aithersearch',
          latencyMs: Math.max(1, Date.now() - startedAt),
        }
      }
    } catch {
      /* fall through to cloud a30 / openAW synthesis */
    }
  }

  // 2. Cloud a30.sh 5-Specialist A2A Engine (Tier 3/4) + openAW cited synthesis
  const a30Promise =
    specialistsUnlocked && typeof fetch === 'function'
      ? fetch(`${SOVEREIGN_TRINITY_ORIGINS.a30}/api/a2a/ask`, {
          method: 'POST',
          mode: 'cors',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            query: scrubbed,
            specialist: resolvedSpecialist,
            mode: opts?.mode || 'quick',
            cite: true,
          }),
          signal: AbortSignal.timeout(10_000),
        })
          .then(async (r) => {
            if (!r.ok) return null
            const ct = (r.headers.get('content-type') || '').toLowerCase()
            if (!ct.includes('application/json')) return null
            return (await r.json().catch(() => null)) as Record<string, unknown> | null
          })
          .catch(() => null)
      : Promise.resolve(null)

  const [a30Doc, openawRes] = await Promise.all([a30Promise, searchOpenawLive(scrubbed)])

  const a30Answer = String(a30Doc?.answer || a30Doc?.summary || a30Doc?.text || '').trim()
  const a30Citations = normalizeCitations(
    (Array.isArray(a30Doc?.citations) ? (a30Doc.citations as Array<Record<string, unknown>>) : [])
      .concat(Array.isArray(a30Doc?.sources) ? (a30Doc.sources as Array<Record<string, unknown>>) : [])
      .concat(Array.isArray(a30Doc?.results) ? (a30Doc.results as Array<Record<string, unknown>>) : []),
  )

  if (a30Answer || a30Citations.length > 0) {
    const mergedCitations = normalizeCitations([...a30Citations, ...openawRes.results])
    return {
      ok: true,
      engine: 'a30',
      specialist: resolvedSpecialist,
      specialistName: specMeta.name,
      answer: a30Answer || openawRes.answer || `${specMeta.name} found ${mergedCitations.length} live sources.`,
      citations: mergedCitations,
      routeLabel: `a30.sh · ${specMeta.name} (${specMeta.role})`,
      source: 'a30_a2a',
      latencyMs: Math.max(1, Date.now() - startedAt),
    }
  }

  if (openawRes.ok && (openawRes.answer || openawRes.results.length > 0)) {
    const citations = normalizeCitations(openawRes.results)
    return {
      ok: true,
      engine: 'a30',
      specialist: resolvedSpecialist,
      specialistName: specialistsUnlocked ? specMeta.name : 'AitherSearch',
      answer:
        openawRes.answer ||
        (specialistsUnlocked
          ? `${specMeta.name} (${specMeta.role}) surfaced ${citations.length} live web source${citations.length === 1 ? '' : 's'} via openAW.`
          : `AitherSearch surfaced ${citations.length} cited web source${citations.length === 1 ? '' : 's'} via openAW.`),
      citations,
      routeLabel: specialistsUnlocked ? `${specMeta.name} · openAW Grounded` : 'AitherSearch · Cited',
      source: 'openaw_api',
      latencyMs: Math.max(1, Date.now() - startedAt),
    }
  }

  return {
    ok: false,
    engine: 'a30',
    specialist: resolvedSpecialist,
    specialistName: specialistsUnlocked ? specMeta.name : 'AitherSearch',
    answer: '',
    citations: [],
    routeLabel: specialistsUnlocked ? `a30.sh · ${specMeta.name}` : 'AitherSearch',
    source: 'offline',
    latencyMs: Math.max(1, Date.now() - startedAt),
    error:
      openawRes.error ||
      (specialistsUnlocked
        ? `Could not reach AitherSearch or a30.sh (${specMeta.name}) right now — check your connection and try again.`
        : 'Could not reach AitherSearch right now — check your connection and try again.'),
  }
}

/**
 * Dispatch a coding / PR verification prompt through Sovereign openCopilot
 * (local Fusion bridge first when permitted, clean cloud/guidance fallback otherwise).
 */
export async function dispatchOpenCopilotTask(
  rawPrompt: string,
  opts?: {
    lane?: OpenCopilotLaneId
    repo?: string
    workspaceSlug?: string
    allowLoopback?: boolean
    tier?: SovereignOsTierId | string
  },
): Promise<TrinityAnswerResult> {
  const scrubbed = scrubSensitiveText(String(rawPrompt || '').trim(), 900).text
  const lane: OpenCopilotLaneId = opts?.lane || 'sovereign'
  const laneMeta = OPENCOPILOT_LANES.find((l) => l.id === lane) || OPENCOPILOT_LANES[0]
  const startedAt = Date.now()

  if (opts?.tier) {
    const caps = getTierCapabilities(opts.tier, 'hearth')
    if (!caps.openCopilot) {
      return {
        ok: false,
        engine: 'opencopilot',
        lane,
        answer: '',
        citations: [],
        routeLabel: `openCopilot · ${laneMeta.label}`,
        source: 'offline',
        latencyMs: 0,
        error: 'openCopilot coding lanes unlock in AitherOS (Tier 2) and above.',
      }
    }
  }

  if (!scrubbed) {
    return {
      ok: false,
      engine: 'opencopilot',
      lane,
      answer: '',
      citations: [],
      routeLabel: `openCopilot · ${laneMeta.label}`,
      source: 'offline',
      error: 'Describe a code change, PR check, or engineering task for openCopilot.',
    }
  }

  const localAllowed = canProbeLocalTrinity({ allowLoopback: opts?.allowLoopback })
  if (localAllowed && typeof fetch === 'function') {
    try {
      const res = await fetch('/api/opencopilot/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          prompt: scrubbed,
          lane,
          repo: opts?.repo || '',
          workspace: opts?.workspaceSlug || getOpenawContext().slug || 'aitherium',
          ...(opts?.tier ? { tier: normalizeSovereignTier(opts.tier, 'aitheros') } : {}),
        }),
        signal: AbortSignal.timeout(15_000),
      })
      const ct = (res.headers.get('content-type') || '').toLowerCase()
      if (res.ok && ct.includes('application/json')) {
        const doc = (await res.json().catch(() => null)) as Record<string, unknown> | null
        const answer = String(doc?.answer || doc?.summary || doc?.reply || doc?.plan || '').trim()
        const citations = normalizeCitations(
          Array.isArray(doc?.citations)
            ? (doc.citations as Array<Record<string, unknown>>)
            : Array.isArray(doc?.sources)
              ? (doc.sources as Array<Record<string, unknown>>)
              : [],
        )
        if (doc?.ok !== false && answer) {
          return {
            ok: true,
            engine: 'opencopilot',
            lane,
            answer,
            citations,
            routeLabel: `openCopilot Local · ${laneMeta.label}`,
            source: 'opencopilot',
            latencyMs: Math.max(1, Date.now() - startedAt),
          }
        }
      }
    } catch {
      /* fall through to cloud openCopilot / openAW */
    }
  }

  if (typeof fetch === 'function') {
    try {
      const res = await fetch(`${SOVEREIGN_TRINITY_ORIGINS.opencopilot}/api/v1/copilot/assist`, {
        method: 'POST',
        mode: 'cors',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ prompt: scrubbed, lane, repo: opts?.repo || '' }),
        signal: AbortSignal.timeout(10_000),
      })
      const ct = (res.headers.get('content-type') || '').toLowerCase()
      if (res.ok && ct.includes('application/json')) {
        const doc = (await res.json().catch(() => null)) as Record<string, unknown> | null
        const answer = String(doc?.answer || doc?.summary || doc?.reply || '').trim()
        if (answer) {
          return {
            ok: true,
            engine: 'opencopilot',
            lane,
            answer,
            citations: normalizeCitations(
              Array.isArray(doc?.citations) ? (doc.citations as Array<Record<string, unknown>>) : [],
            ),
            routeLabel: `openCopilot · ${laneMeta.label}`,
            source: 'opencopilot',
            latencyMs: Math.max(1, Date.now() - startedAt),
          }
        }
      }
    } catch {
      /* fall through to openAW grounded coding brief */
    }
  }

  const openawFallback = await searchOpenawLive(scrubbed)
  if (openawFallback.ok && (openawFallback.answer || openawFallback.results.length > 0)) {
    return {
      ok: true,
      engine: 'opencopilot',
      lane,
      answer:
        openawFallback.answer ||
        `openCopilot (${laneMeta.label}) gathered ${openawFallback.results.length} references for your coding task.`,
      citations: normalizeCitations(openawFallback.results),
      routeLabel: `openCopilot · ${laneMeta.label}`,
      source: 'openaw_api',
      latencyMs: Math.max(1, Date.now() - startedAt),
    }
  }

  return {
    ok: false,
    engine: 'opencopilot',
    lane,
    answer: '',
    citations: [],
    routeLabel: `openCopilot · ${laneMeta.label}`,
    source: 'offline',
    latencyMs: Math.max(1, Date.now() - startedAt),
    error: `openCopilot (${laneMeta.label}) is offline in this browser preview — connect a local AitherOS workstation or sign in at openaw.org.`,
  }
}

/** Curated inline openAW Workspace & App Store quick links for in-OS launch (tier-filtered, no forced external tab bounce). */
export function getOpenAwQuickLaunchApps(
  tier?: SovereignOsTierId | string,
  limit = 8,
): EcosystemAppItem[] {
  const caps = tier ? getTierCapabilities(tier, 'hearth') : null
  const priority =
    caps?.id === 'hearth'
      ? ['aitherone', 'aithernexus', 'aitherchat', 'aitherbrowser', 'aither-strata', 'aither-mail', 'grantdesk']
      : ['aitherone', 'aithernexus', 'aitherchat', 'aitherbrowser', 'awsh', 'mesh-beam', 'business-desk', 'grantdesk']
  const pool = caps
    ? filterEcosystemAppsForTier(CANONICAL_ECOSYSTEM_APPS, caps.id)
    : [...CANONICAL_ECOSYSTEM_APPS]
  const sorted = [...pool].sort((a, b) => {
    const ai = priority.indexOf(a.slug)
    const bi = priority.indexOf(b.slug)
    if (ai >= 0 && bi >= 0) return ai - bi
    if (ai >= 0) return -1
    if (bi >= 0) return 1
    return a.name.localeCompare(b.name)
  })
  return sorted.slice(0, Math.max(1, limit))
}
