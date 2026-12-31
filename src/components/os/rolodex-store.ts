'use client'

/**
 * Clean-Room Local Rolodex Store for UprizeOS (Apache-2.0).
 * Persists user pins in `localStorage['uprizeos:rolodex:v1']` with
 * synchronous validation, safe target sanitization, and cross-tab sync.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export type RolodexDeck = 'Play' | 'Create' | 'Ops' | 'Custom'
export type RolodexKind = 'app' | 'url'
export type RolodexOpenMode = 'window' | 'tab'
export type RolodexSyncState = 'idle' | 'syncing' | 'synced' | 'local'

export interface RolodexItem {
  id: string
  title: string
  subtitle?: string
  kind: RolodexKind
  target: string
  deck: RolodexDeck
  favorite: boolean
  openMode?: RolodexOpenMode
  adminOnly?: boolean
  order: number
}

export interface AddRolodexInput {
  title: string
  subtitle?: string
  kind: RolodexKind
  target: string
  deck: RolodexDeck
  favorite?: boolean
  openMode?: RolodexOpenMode
}

export const ROLODEX_DECKS: readonly RolodexDeck[] = ['Play', 'Create', 'Ops', 'Custom']
const VALID_DECK_SET: ReadonlySet<string> = new Set(ROLODEX_DECKS)
const STORAGE_KEY = 'uprizeos:rolodex:v1'
const MAX_ITEMS = 120

export const DEFAULT_ROLODEX_ITEMS: ReadonlyArray<RolodexItem> = [
  {
    id: 'up_basic_browser',
    title: 'Browser',
    subtitle: 'Web browser window',
    kind: 'app',
    target: 'browser',
    deck: 'Ops',
    favorite: true,
    order: 0,
  },
  {
    id: 'up_basic_terminal',
    title: 'Terminal',
    subtitle: 'Interactive command shell',
    kind: 'app',
    target: 'terminal',
    deck: 'Ops',
    favorite: true,
    order: 1,
  },
  {
    id: 'up_basic_files',
    title: 'Files',
    subtitle: 'Documents & workspace files',
    kind: 'app',
    target: 'files',
    deck: 'Ops',
    favorite: true,
    order: 2,
  },
  {
    id: 'up_basic_earth',
    title: 'Planet Earth',
    subtitle: 'Interactive 3D world globe & live feeds',
    kind: 'app',
    target: 'earth',
    deck: 'Ops',
    favorite: true,
    order: 3,
  },
  {
    id: 'up_basic_agents',
    title: 'Agent Swarm',
    subtitle: 'Live graph of active AI agents',
    kind: 'app',
    target: 'agents',
    deck: 'Ops',
    favorite: true,
    order: 4,
  },
  {
    id: 'up_basic_settings',
    title: 'Settings',
    subtitle: 'Display, voice, keyboard & AI providers',
    kind: 'app',
    target: 'settings',
    deck: 'Ops',
    favorite: false,
    order: 5,
  },
  {
    id: 'up_artcraft',
    title: 'ArtCraft',
    subtitle: 'Open-web 2D/3D creative editor',
    kind: 'url',
    target: 'https://getartcraft.com/',
    deck: 'Create',
    favorite: true,
    openMode: 'tab',
    order: 6,
  },
  {
    id: 'up_basic_workos',
    title: 'AitherIdentity Console',
    subtitle: 'SSO, AuthKit, Radar, SCIM, RBAC/FGA, Vault & SIEM',
    kind: 'app',
    target: 'workos',
    deck: 'Ops',
    favorite: true,
    order: 7,
  },
  {
    id: 'up_basic_salescompel',
    title: 'SalesCompel CRM',
    subtitle: 'Deals pipeline, accounts & Salesforce import',
    kind: 'app',
    target: 'salescompel',
    deck: 'Ops',
    favorite: true,
    order: 8,
  },
  {
    id: 'up_basic_zeroauthy',
    title: 'ZeroAuthy IAM',
    subtitle: 'OIDC PKCE & identity discovery',
    kind: 'app',
    target: 'zeroauthy',
    deck: 'Ops',
    favorite: false,
    order: 9,
  },
  {
    id: 'up_proton',
    title: 'Proton Suite',
    subtitle: 'Encrypted Mail, Pass vaults, Drive & Lumo',
    kind: 'app',
    target: 'proton',
    deck: 'Ops',
    favorite: true,
    order: 10,
  },
  {
    id: 'up_ext_shop',
    title: 'Extensions & Backends',
    subtitle: 'awpacks, skills, AI routing & AitherShop',
    kind: 'app',
    target: 'extensions',
    deck: 'Ops',
    favorite: true,
    order: 11,
  },
  {
    id: 'up_aither_brain',
    title: 'Aither Brain',
    subtitle: 'Personal & Company memory, Web Search & Deep Research',
    kind: 'app',
    target: 'brain',
    deck: 'Ops',
    favorite: true,
    order: 12,
  },
]

export function sanitizeRolodexTarget(kind: RolodexKind, raw: string): string | null {
  const s = (raw || '').trim()
  if (!s || s.length > 400) return null
  if (kind === 'app') return /^[a-z0-9_-]{1,64}$/i.test(s) ? s : null
  if (/[\u0000-\u001f\u007f]/.test(s)) return null
  if (
    s.startsWith('https://') ||
    s.startsWith('http://localhost') ||
    s.startsWith('http://127.0.0.1') ||
    (s.startsWith('/') && !s.startsWith('//'))
  ) {
    return s
  }
  return null
}

export function validateRolodexInput(
  input: AddRolodexInput,
):
  | {
      ok: true
      title: string
      subtitle?: string
      kind: RolodexKind
      target: string
      deck: RolodexDeck
      favorite: boolean
      openMode: RolodexOpenMode
    }
  | { ok: false; error: string } {
  const title = (input.title || '').trim().slice(0, 80)
  if (!title) return { ok: false, error: 'Title is required' }
  const kind: RolodexKind = input.kind === 'app' ? 'app' : 'url'
  const target = sanitizeRolodexTarget(kind, input.target)
  if (!target) {
    return {
      ok: false,
      error: kind === 'app' ? 'App ID must use letters, numbers, dashes, or underscores' : 'URL must start with https:// or /',
    }
  }
  const deck: RolodexDeck = VALID_DECK_SET.has(input.deck) ? input.deck : 'Custom'
  return {
    ok: true,
    title,
    subtitle: input.subtitle?.trim().slice(0, 140) || undefined,
    kind,
    target,
    deck,
    favorite: input.favorite ?? true,
    openMode: input.openMode ?? (kind === 'url' ? 'tab' : 'window'),
  }
}

export function normalizeLoadedRolodexItems(raw: unknown): RolodexItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return [...DEFAULT_ROLODEX_ITEMS]
  const valid: RolodexItem[] = []
  const seenIds = new Set<string>()
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const rec = entry as Partial<RolodexItem>
    const id = typeof rec.id === 'string' ? rec.id.trim() : ''
    const title = typeof rec.title === 'string' ? rec.title.trim().slice(0, 80) : ''
    const kind: RolodexKind = rec.kind === 'url' ? 'url' : 'app'
    const target = typeof rec.target === 'string' ? sanitizeRolodexTarget(kind, rec.target) : null
    if (!id || !title || !target || seenIds.has(id)) continue
    seenIds.add(id)
    const deck: RolodexDeck = typeof rec.deck === 'string' && VALID_DECK_SET.has(rec.deck) ? (rec.deck as RolodexDeck) : 'Custom'
    valid.push({
      id,
      title,
      subtitle: typeof rec.subtitle === 'string' ? rec.subtitle.trim().slice(0, 140) || undefined : undefined,
      kind,
      target,
      deck,
      favorite: Boolean(rec.favorite),
      openMode: rec.openMode === 'tab' || rec.openMode === 'window' ? rec.openMode : undefined,
      adminOnly: rec.adminOnly ? true : undefined,
      order: valid.length,
    })
    if (valid.length >= MAX_ITEMS) break
  }
  return valid.length > 0 ? valid : [...DEFAULT_ROLODEX_ITEMS]
}

function loadItems(): RolodexItem[] {
  if (typeof window === 'undefined') return [...DEFAULT_ROLODEX_ITEMS]
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return [...DEFAULT_ROLODEX_ITEMS]
    return normalizeLoadedRolodexItems(JSON.parse(raw))
  } catch {
    return [...DEFAULT_ROLODEX_ITEMS]
  }
}

export function useRolodex(_isAdmin?: boolean | { isAdmin?: boolean }) {
  const [allItems, setAllItems] = useState<RolodexItem[]>(() => [...DEFAULT_ROLODEX_ITEMS])
  const allItemsRef = useRef<RolodexItem[]>(allItems)
  allItemsRef.current = allItems
  const [syncState] = useState<RolodexSyncState>('local')

  useEffect(() => {
    setAllItems(loadItems())
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY) {
        setAllItems(loadItems())
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const commit = useCallback((updater: (prev: RolodexItem[]) => RolodexItem[]) => {
    setAllItems((prev) => {
      const next = updater(prev).slice(0, MAX_ITEMS).map((it, idx) => ({ ...it, order: idx }))
      allItemsRef.current = next
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // ignore quota errors
      }
      return next
    })
  }, [])

  const toggleFavorite = useCallback((id: string) => {
    commit((prev) => {
      if (prev.some((it) => it.id === id)) {
        return prev.map((it) => (it.id === id ? { ...it, favorite: !it.favorite } : it))
      }
      const def = DEFAULT_ROLODEX_ITEMS.find((it) => it.id === id)
      return def ? [...prev, { ...def, favorite: !def.favorite }] : prev
    })
  }, [commit])

  const addItem = useCallback((input: AddRolodexInput): string | null => {
    const validated = validateRolodexInput(input)
    if (!validated.ok) return validated.error
    const item: RolodexItem = {
      id: `pin_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: validated.title,
      subtitle: validated.subtitle,
      kind: validated.kind,
      target: validated.target,
      deck: validated.deck,
      favorite: validated.favorite,
      openMode: validated.openMode,
      order: 0,
    }
    commit((prev) => [...prev, item])
    return null
  }, [commit])

  const updateItem = useCallback((id: string, patch: Partial<AddRolodexInput>): string | null => {
    const existing = allItemsRef.current.find((it) => it.id === id)
    if (!existing) return 'Card not found'
    const merged: AddRolodexInput = {
      title: patch.title !== undefined ? patch.title : existing.title,
      subtitle: patch.subtitle !== undefined ? patch.subtitle : existing.subtitle,
      kind: patch.kind ?? existing.kind,
      target: patch.target !== undefined ? patch.target : existing.target,
      deck: patch.deck ?? existing.deck,
      favorite: patch.favorite ?? existing.favorite,
      openMode: patch.openMode ?? existing.openMode,
    }
    const validated = validateRolodexInput(merged)
    if (!validated.ok) return validated.error
    commit((prev) =>
      prev.map((it) =>
        it.id === id
          ? {
              ...it,
              title: validated.title,
              subtitle: validated.subtitle,
              kind: validated.kind,
              target: validated.target,
              deck: validated.deck,
              favorite: validated.favorite,
              openMode: validated.openMode,
            }
          : it,
      ),
    )
    return null
  }, [commit])

  const removeItem = useCallback((id: string) => {
    commit((prev) => prev.filter((it) => it.id !== id))
  }, [commit])

  const moveItem = useCallback((id: string, dir: -1 | 1) => {
    commit((prev) => {
      const idx = prev.findIndex((it) => it.id === id)
      const nextIdx = idx + dir
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev
      const copy = prev.slice()
      const [moved] = copy.splice(idx, 1)
      copy.splice(nextIdx, 0, moved)
      return copy
    })
  }, [commit])

  const reorderItem = useCallback((fromIdx: number, toIdx: number) => {
    commit((prev) => {
      if (fromIdx < 0 || toIdx < 0 || fromIdx >= prev.length || toIdx >= prev.length || fromIdx === toIdx) {
        return prev
      }
      const copy = prev.slice()
      const [moved] = copy.splice(fromIdx, 1)
      copy.splice(toIdx, 0, moved)
      return copy
    })
  }, [commit])

  const resetDefaults = useCallback(() => {
    commit(() => [...DEFAULT_ROLODEX_ITEMS])
  }, [commit])

  const items = useMemo(() => allItems, [allItems])

  return {
    items,
    allItems,
    syncState,
    toggleFavorite,
    addItem,
    updateItem,
    removeItem,
    moveItem,
    reorderItem,
    resetDefaults,
  }
}
