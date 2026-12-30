export const ADAPTIVE_BAR_STORAGE_KEY = 'aither_adaptive_bar_v1'

export type AdaptiveTierKey = 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'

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
    { id: 'signxline', label: 'SignXLine', icon: '✎', hint: 'eSignature Envelopes & Vault', accent: '#FACC15', tier: 'uprizeos' },
    { id: 'sophidora', label: 'Sophidora', icon: '▤', hint: 'Team Wiki & Runbooks', accent: '#A78BFA', tier: 'uprizeos' },
    { id: 'whisperwell', label: 'Whisperwell', icon: '◉', hint: 'Team & Agent Streams', accent: '#38BDF8', tier: 'uprizeos' },
    { id: 'serenehr', label: 'SereneHR', icon: '◎', hint: 'People Ops & ADA Vault', accent: '#F472B6', tier: 'uprizeos' },
    { id: 'greetwell', label: 'Greetwell', icon: '✦', hint: '$0/res Support Inbox', accent: '#38BDF8', tier: 'uprizeos' },
    { id: 'datawell', label: 'DataWell', icon: '◫', hint: 'SLO Monitors & Chronicle', accent: '#A78BFA', tier: 'uprizeos' },
    { id: 'zeroauthy', label: 'ZeroAuthy', icon: '⌘', hint: 'SSO, OIDC & SCIM', accent: '#FACC15', tier: 'uprizeos' },
    { id: 'server_manager', label: 'Server', icon: '⊞', hint: 'Sovereign Server Manager', accent: '#38BDF8', tier: 'uprizeos' },
    { id: 'terminal', label: 'Shell', icon: '>_', hint: 'awsh Interactive Terminal', accent: '#38BDF8', tier: 'uprizeos' },
    { id: 'files', label: 'Files', icon: '▤', hint: 'Workspace Files & Strata', accent: '#38BDF8', tier: 'uprizeos' },
    { id: 'hydra_ops', label: 'Morning Brief', icon: '⚡', hint: 'T0/T1/T2 Autonomous Ops', accent: '#FACC15', tier: 'uprizeos' },
    { id: 'swarms', label: 'Swarms', icon: '⬡', hint: 'Agent Swarm Beadspace', accent: '#A78BFA', tier: 'uprizeos' },
    { id: 'ai_brief', label: 'AI Brief', icon: '✦', hint: 'Live Dynamic Ops Brief', accent: '#38BDF8', tier: 'uprizeos' },
  ],
  fairies: [
    { id: 'fabric', label: 'Fabric', icon: '⚡', hint: 'GPU Cluster Fabric & NVML', accent: '#38BDF8', tier: 'fairies' },
    { id: 'swarms', label: 'Swarms', icon: '⬡', hint: 'Swarm100K Beadspace', accent: '#A78BFA', tier: 'fairies' },
    { id: 'a30_a2a', label: 'a30.sh', icon: '✦', hint: 'A2A Engine · a30.sh', accent: '#38BDF8', tier: 'fairies' },
    { id: 'models', label: 'awzeal', icon: '◈', hint: 'Models & MicroScheduler', accent: '#38BDF8', tier: 'fairies' },
    { id: 'mesh', label: 'Mesh / PXE', icon: '⊞', hint: 'AitherMesh & Server Roles', accent: '#38BDF8', tier: 'fairies' },
    { id: 'earth', label: 'OSINT / Earth', icon: '◎', hint: '3D Planet Earth Explorer', accent: '#38BDF8', tier: 'fairies' },
    { id: 'terminal', label: 'awsh', icon: '>_', hint: 'Cluster Shell Terminal', accent: '#38BDF8', tier: 'fairies' },
    { id: 'ai_brief', label: 'AI Cluster', icon: '✦', hint: 'Dynamic Spatial Brief', accent: '#FACC15', tier: 'fairies' },
  ],
  aitheros: [
    { id: 'terminal', label: 'awsh', icon: '>_', hint: 'Developer Shell', accent: '#38BDF8', tier: 'aitheros' },
    { id: 'a2a_studio', label: 'MCP Portal', icon: '◈', hint: 'A2A & MCP Tools', accent: '#38BDF8', tier: 'aitheros' },
    { id: 'files', label: 'Strata', icon: '▤', hint: 'Repos & Strata', accent: '#38BDF8', tier: 'aitheros' },
    { id: 'swarms', label: 'Swarms', icon: '⬡', hint: 'Agent Swarms', accent: '#A78BFA', tier: 'aitheros' },
  ],
  hearth: [
    { id: 'openaw', label: 'OpenAW', icon: '✿', hint: 'Personal Feed & Ask', accent: '#F59E0B', tier: 'hearth' },
    { id: 'files', label: 'Homestead', icon: '▤', hint: 'Notes & Files', accent: '#F59E0B', tier: 'hearth' },
    { id: 'proton', label: 'Mail', icon: '◈', hint: 'Personal Mail', accent: '#38BDF8', tier: 'hearth' },
  ],
}

function defaultBucket(): AdaptiveTierBucket {
  return { counts: {}, lastUsed: {}, pinned: [] }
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
    return {
      version: 1,
      enabled: parsed.enabled !== false,
      tiers: parsed.tiers && typeof parsed.tiers === 'object' ? parsed.tiers : {},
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
): AdaptiveBarStoreState {
  const key = adaptiveScopeKey(tier, workspace)
  const prev = state.tiers[key] || defaultBucket()
  const nextBucket: AdaptiveTierBucket = {
    counts: {
      ...prev.counts,
      [itemId]: (prev.counts[itemId] || 0) + 1,
    },
    lastUsed: {
      ...prev.lastUsed,
      [itemId]: Date.now(),
    },
    pinned: [...(prev.pinned || [])],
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
  const key = adaptiveScopeKey(tier, workspace)
  const prev = state.tiers[key] || defaultBucket()
  const pinnedSet = new Set(prev.pinned || [])
  if (pinnedSet.has(itemId)) pinnedSet.delete(itemId)
  else pinnedSet.add(itemId)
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
  const prev = state.tiers[key] || defaultBucket()
  const next: AdaptiveBarStoreState = {
    ...state,
    tiers: {
      ...state.tiers,
      [key]: {
        counts: {},
        lastUsed: {},
        pinned: [...(prev.pinned || [])],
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
): RankedAdaptiveItem[] {
  const catalog = DEFAULT_ADAPTIVE_CATALOG[tier] || DEFAULT_ADAPTIVE_CATALOG.uprizeos
  const bucket = state.tiers[adaptiveScopeKey(tier, workspace)] || defaultBucket()
  const pinnedSet = new Set(bucket.pinned || [])
  const maxRecent = Math.max(1, ...Object.values(bucket.lastUsed || { _: 1 }))

  return catalog
    .map((entry, idx) => {
      const count = bucket.counts[entry.id] || 0
      const lastUsed = bucket.lastUsed[entry.id] || 0
      const pinned = pinnedSet.has(entry.id)
      const recencyBonus = lastUsed > 0 ? (lastUsed / maxRecent) * 10 : 0
      const score = (pinned ? 1_000_000 : 0) + count * 100 + recencyBonus + (catalog.length - idx) * 0.01
      return { ...entry, count, lastUsed, pinned, score }
    })
    .sort((a, b) => b.score - a.score)
}
