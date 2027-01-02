export const ADAPTIVE_BAR_STORAGE_KEY = 'aither_adaptive_bar_v1'

export type AdaptiveTierKey = 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'

export interface AdaptiveTierMeta {
  id: AdaptiveTierKey
  label: string
  shortLabel: string
  glyph: string
  accent: string
}

export const ADAPTIVE_TIER_META: Record<AdaptiveTierKey, AdaptiveTierMeta> = {
  hearth: { id: 'hearth', label: 'HearthOS', shortLabel: 'Hearth', glyph: '✿', accent: '#f5a642' },
  aitheros: { id: 'aitheros', label: 'AitherOS', shortLabel: 'Aither', glyph: '◈', accent: '#38bdf8' },
  uprizeos: { id: 'uprizeos', label: 'UprizeOS', shortLabel: 'Uprize', glyph: '▲', accent: '#34d399' },
  fairies: { id: 'fairies', label: 'FAIRIES', shortLabel: 'Fairies', glyph: '✦', accent: '#e8b04a' },
}

export function formatAdaptiveTierLabel(tier: AdaptiveTierKey): string {
  return (ADAPTIVE_TIER_META[tier] ?? ADAPTIVE_TIER_META.uprizeos).label
}

export interface AdaptiveTierBucket {
  counts: Record<string, number>
  lastUsed: Record<string, number>
  pinned: string[]
}

export interface AdaptiveBarStoreState {
  version: 1
  enabled: boolean
  tiers: Record<string, AdaptiveTierBucket>
}

export interface AdaptiveCatalogEntry {
  id: string
  label: string
  icon: string
  hint: string
  accent: string
  tier: AdaptiveTierKey
}

export interface RankedAdaptiveItem extends AdaptiveCatalogEntry {
  count: number
  lastUsed: number
  pinned: boolean
  score: number
}

export const DEFAULT_ADAPTIVE_CATALOG: Record<AdaptiveTierKey, readonly AdaptiveCatalogEntry[]> = {
  uprizeos: [
    { id: 'salescompel', label: 'SalesCompel', icon: '◈', hint: 'CRM Pipeline & Deals', accent: '#38BDF8', tier: 'uprizeos' },
    { id: 'servidora', label: 'Servidora', icon: '▣', hint: 'ITSM Incidents & CMDB', accent: '#38BDF8', tier: 'uprizeos' },
    { id: 'gidora', label: 'Gidora', icon: '⎇', hint: 'Engineering Issues & Sprints', accent: '#38BDF8', tier: 'uprizeos' },
    { id: 'signxline', label: 'SignXLine', icon: '✎', hint: 'eSignature Envelopes & Vault', accent: '#F5A642', tier: 'uprizeos' },
    { id: 'sophidora', label: 'Sophidora', icon: '▤', hint: 'Team Wiki & Runbooks', accent: '#A78BFA', tier: 'uprizeos' },
    { id: 'whisperwell', label: 'Whisperwell', icon: '◉', hint: 'Team & Agent Streams', accent: '#38BDF8', tier: 'uprizeos' },
    { id: 'serenehr', label: 'SereneHR', icon: '◎', hint: 'People Ops & ADA Vault', accent: '#F472B6', tier: 'uprizeos' },
    { id: 'greetwell', label: 'Greetwell', icon: '✦', hint: '$0/res Support Inbox', accent: '#34D399', tier: 'uprizeos' },
    { id: 'datawell', label: 'DataWell', icon: '◫', hint: 'SLO Monitors & Chronicle', accent: '#A78BFA', tier: 'uprizeos' },
    { id: 'zeroauthy', label: 'ZeroAuthy', icon: '⌘', hint: 'SSO, OIDC & SCIM', accent: '#F5A642', tier: 'uprizeos' },
    { id: 'server_manager', label: 'Server', icon: '⊞', hint: 'Sovereign Server Manager', accent: '#38BDF8', tier: 'uprizeos' },
    { id: 'terminal', label: 'Shell', icon: '>_', hint: 'awsh Interactive Terminal', accent: '#38BDF8', tier: 'uprizeos' },
    { id: 'files', label: 'Files', icon: '▤', hint: 'Workspace Files & Strata', accent: '#38BDF8', tier: 'uprizeos' },
    { id: 'hydra_ops', label: 'Morning Brief', icon: '◎', hint: 'T0/T1/T2 Autonomous Ops', accent: '#F5A642', tier: 'uprizeos' },
    { id: 'swarms', label: 'Swarms', icon: '⬡', hint: 'Agent Swarm Beadspace', accent: '#A78BFA', tier: 'uprizeos' },
    { id: 'ai_brief', label: 'AI Brief', icon: '✦', hint: 'Live Dynamic Ops Brief', accent: '#34D399', tier: 'uprizeos' },
  ],
  fairies: [
    { id: 'fabric', label: 'Fabric', icon: '◈', hint: 'GPU Cluster Fabric & Compute', accent: '#38BDF8', tier: 'fairies' },
    { id: 'swarms', label: 'Swarms', icon: '⬡', hint: 'Swarm100K Beadspace', accent: '#A78BFA', tier: 'fairies' },
    { id: 'a30_a2a', label: 'a30.sh', icon: '✦', hint: 'A2A Engine · a30.sh', accent: '#38BDF8', tier: 'fairies' },
    { id: 'models', label: 'awzeal', icon: '◈', hint: 'Models & MicroScheduler', accent: '#38BDF8', tier: 'fairies' },
    { id: 'mesh', label: 'Mesh', icon: '⊞', hint: 'AitherMesh & Server Roles', accent: '#38BDF8', tier: 'fairies' },
    { id: 'earth', label: 'Planet Earth', icon: '◎', hint: '3D Planet Earth Explorer', accent: '#38BDF8', tier: 'fairies' },
    { id: 'terminal', label: 'awsh', icon: '>_', hint: 'Cluster Shell Terminal', accent: '#38BDF8', tier: 'fairies' },
    { id: 'ai_brief', label: 'AI Cluster', icon: '✦', hint: 'Dynamic Spatial Brief', accent: '#E8B04A', tier: 'fairies' },
  ],
  aitheros: [
    { id: 'terminal', label: 'awsh', icon: '>_', hint: 'Developer Shell', accent: '#38BDF8', tier: 'aitheros' },
    { id: 'a2a_studio', label: 'MCP Portal', icon: '◈', hint: 'A2A & MCP Tools', accent: '#38BDF8', tier: 'aitheros' },
    { id: 'files', label: 'Strata', icon: '▤', hint: 'Repos & Strata', accent: '#38BDF8', tier: 'aitheros' },
    { id: 'swarms', label: 'Swarms', icon: '⬡', hint: 'Agent Swarms', accent: '#A78BFA', tier: 'aitheros' },
  ],
  hearth: [
    { id: 'openaw', label: 'OpenAW', icon: '✿', hint: 'Personal Feed & Ask', accent: '#F5A642', tier: 'hearth' },
    { id: 'files', label: 'Homestead', icon: '▤', hint: 'Notes & Files', accent: '#F5A642', tier: 'hearth' },
    { id: 'proton', label: 'Mail', icon: '◈', hint: 'Personal Mail', accent: '#38BDF8', tier: 'hearth' },
  ],
}

const RECENCY_HALF_LIFE_MS = 24 * 60 * 60 * 1000

function defaultBucket(): AdaptiveTierBucket {
  return { counts: {}, lastUsed: {}, pinned: [] }
}

function sanitizeNumberMap(input: unknown): Record<string, number> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {}
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
      out[k] = v
    }
  }
  return out
}

function sanitizeBucket(input: unknown): AdaptiveTierBucket {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return defaultBucket()
  }
  const raw = input as Partial<AdaptiveTierBucket>
  const pinnedRaw = Array.isArray(raw.pinned) ? raw.pinned : []
  const pinned = Array.from(
    new Set(pinnedRaw.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)),
  )
  return {
    counts: sanitizeNumberMap(raw.counts),
    lastUsed: sanitizeNumberMap(raw.lastUsed),
    pinned,
  }
}

export function createDefaultAdaptiveBarState(): AdaptiveBarStoreState {
  return { version: 1, enabled: true, tiers: {} }
}

export function adaptiveScopeKey(tier: AdaptiveTierKey, workspace: string): string {
  const ws = (workspace || 'openaw').trim().toLowerCase() || 'openaw'
  return `${tier}::${ws}`
}

export function loadAdaptiveBarState(): AdaptiveBarStoreState {
  if (typeof window === 'undefined') return createDefaultAdaptiveBarState()
  try {
    const raw = window.localStorage.getItem(ADAPTIVE_BAR_STORAGE_KEY)
    if (!raw) return createDefaultAdaptiveBarState()
    const parsed = JSON.parse(raw) as Partial<AdaptiveBarStoreState>
    const tiers: Record<string, AdaptiveTierBucket> = {}
    if (parsed.tiers && typeof parsed.tiers === 'object' && !Array.isArray(parsed.tiers)) {
      for (const [scope, bucket] of Object.entries(parsed.tiers)) {
        tiers[scope] = sanitizeBucket(bucket)
      }
    }
    return {
      version: 1,
      enabled: parsed.enabled !== false,
      tiers,
    }
  } catch {
    return createDefaultAdaptiveBarState()
  }
}

export function saveAdaptiveBarState(state: AdaptiveBarStoreState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(ADAPTIVE_BAR_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore storage quota failures
  }
}

export function recordAdaptiveUsage(
  state: AdaptiveBarStoreState,
  tier: AdaptiveTierKey,
  workspace: string,
  itemId: string,
  nowMs?: number,
): AdaptiveBarStoreState {
  const cleanId = (itemId || '').trim()
  if (!cleanId) return state
  const key = adaptiveScopeKey(tier, workspace)
  const prev = sanitizeBucket(state.tiers[key])
  const stamp = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now()
  const nextBucket: AdaptiveTierBucket = {
    counts: {
      ...prev.counts,
      [cleanId]: (prev.counts[cleanId] || 0) + 1,
    },
    lastUsed: {
      ...prev.lastUsed,
      [cleanId]: stamp,
    },
    pinned: [...prev.pinned],
  }
  const next: AdaptiveBarStoreState = {
    ...state,
    tiers: { ...state.tiers, [key]: nextBucket },
  }
  saveAdaptiveBarState(next)
  return next
}

export function toggleAdaptivePin(
  state: AdaptiveBarStoreState,
  tier: AdaptiveTierKey,
  workspace: string,
  itemId: string,
): AdaptiveBarStoreState {
  const cleanId = (itemId || '').trim()
  if (!cleanId) return state
  const key = adaptiveScopeKey(tier, workspace)
  const prev = sanitizeBucket(state.tiers[key])
  const pinnedSet = new Set(prev.pinned)
  if (pinnedSet.has(cleanId)) pinnedSet.delete(cleanId)
  else pinnedSet.add(cleanId)
  const next: AdaptiveBarStoreState = {
    ...state,
    tiers: {
      ...state.tiers,
      [key]: {
        ...prev,
        pinned: Array.from(pinnedSet),
      },
    },
  }
  saveAdaptiveBarState(next)
  return next
}

export function setAdaptiveBarEnabled(
  state: AdaptiveBarStoreState,
  enabled: boolean,
): AdaptiveBarStoreState {
  const next: AdaptiveBarStoreState = { ...state, enabled }
  saveAdaptiveBarState(next)
  return next
}

export function resetAdaptiveLearned(
  state: AdaptiveBarStoreState,
  tier: AdaptiveTierKey,
  workspace: string,
): AdaptiveBarStoreState {
  const key = adaptiveScopeKey(tier, workspace)
  const prev = sanitizeBucket(state.tiers[key])
  const next: AdaptiveBarStoreState = {
    ...state,
    tiers: {
      ...state.tiers,
      [key]: {
        counts: {},
        lastUsed: {},
        pinned: [...prev.pinned],
      },
    },
  }
  saveAdaptiveBarState(next)
  return next
}

export function rankAdaptiveCatalog(
  tier: AdaptiveTierKey,
  workspace: string,
  state: AdaptiveBarStoreState,
  nowMs?: number,
): RankedAdaptiveItem[] {
  const catalog = DEFAULT_ADAPTIVE_CATALOG[tier] || DEFAULT_ADAPTIVE_CATALOG.uprizeos
  const bucket = sanitizeBucket(state.tiers[adaptiveScopeKey(tier, workspace)])
  const pinnedOrder = new Map<string, number>()
  bucket.pinned.forEach((id, idx) => pinnedOrder.set(id, idx))

  const lastUsedValues = Object.values(bucket.lastUsed)
  const maxRecent = lastUsedValues.length > 0 ? Math.max(...lastUsedValues) : 0
  const refNow =
    typeof nowMs === 'number' && Number.isFinite(nowMs)
      ? Math.max(nowMs, maxRecent)
      : Math.max(Date.now(), maxRecent)

  const learningActive = state.enabled !== false

  return catalog
    .map((entry, idx) => {
      const count = bucket.counts[entry.id] || 0
      const lastUsed = bucket.lastUsed[entry.id] || 0
      const pinRank = pinnedOrder.get(entry.id)
      const pinned = pinRank !== undefined
      const pinScore = pinned ? 1_000_000 + (bucket.pinned.length - pinRank) * 1000 : 0
      const recencyBonus =
        learningActive && lastUsed > 0
          ? Math.exp(-Math.max(0, refNow - lastUsed) / RECENCY_HALF_LIFE_MS) * 10
          : 0
      const frequencyScore = learningActive ? count * 100 : 0
      const score = pinScore + frequencyScore + recencyBonus + (catalog.length - idx) * 0.01
      return { ...entry, count, lastUsed, pinned, score }
    })
    .sort((a, b) => b.score - a.score)
}
