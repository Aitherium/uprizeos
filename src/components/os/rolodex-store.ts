'use client'

/**
 * Clean-Room Local Rolodex Store for UprizeOS (Apache-2.0).
 * Persists user pins in `localStorage['uprizeos:rolodex:v1']`.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'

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

function sanitizeTarget(kind: RolodexKind, raw: string): string | null {
  const s = (raw || '').trim()
  if (!s || s.length > 400) return null
  if (kind === 'app') return /^[a-z0-9_-]{1,64}$/i.test(s) ? s : null
  if (
    s.startsWith('https://') ||
    s.startsWith('http://localhost') ||
    s.startsWith('http://127.0.0.1') ||
    s.startsWith('/')
  ) {
    return s
  }
  return null
}

function loadItems(): RolodexItem[] {
  if (typeof window === 'undefined') return [...DEFAULT_ROLODEX_ITEMS]
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return [...DEFAULT_ROLODEX_ITEMS]
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.length > 0) return parsed as RolodexItem[]
  } catch {
    // ignore storage errors
  }
  return [...DEFAULT_ROLODEX_ITEMS]
}

export function useRolodex(_isAdmin?: boolean | { isAdmin?: boolean }) {
  const [allItems, setAllItems] = useState<RolodexItem[]>(() => [...DEFAULT_ROLODEX_ITEMS])
  const [syncState] = useState<RolodexSyncState>('local')

  useEffect(() => {
    setAllItems(loadItems())
  }, [])

  const commit = useCallback((updater: (prev: RolodexItem[]) => RolodexItem[]) => {
    setAllItems((prev) => {
      const next = updater(prev).slice(0, MAX_ITEMS).map((it, idx) => ({ ...it, order: idx }))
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
    const target = sanitizeTarget(input.kind, input.target)
    if (!target) return input.kind === 'app' ? 'Invalid app id' : 'URL must start with https:// or /'
    const title = (input.title || '').trim().slice(0, 80)
    if (!title) return 'Title is required'
    const item: RolodexItem = {
      id: `pin_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      subtitle: input.subtitle?.trim().slice(0, 140) || undefined,
      kind: input.kind,
      target,
      deck: input.deck || 'Custom',
      favorite: input.favorite ?? true,
      openMode: input.openMode ?? (input.kind === 'url' ? 'tab' : 'window'),
      order: 0,
    }
    commit((prev) => [...prev, item])
    return null
  }, [commit])

  const updateItem = useCallback((id: string, patch: Partial<AddRolodexInput>): string | null => {
    let err: string | null = null
    commit((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it
        const nextKind = patch.kind ?? it.kind
        const nextTarget = patch.target !== undefined ? sanitizeTarget(nextKind, patch.target) : it.target
        if (!nextTarget) {
          err = nextKind === 'app' ? 'Invalid app id' : 'URL must start with https:// or /'
          return it
        }
        const nextTitle = patch.title !== undefined ? patch.title.trim().slice(0, 80) : it.title
        if (!nextTitle) {
          err = 'Title is required'
          return it
        }
        return {
          ...it,
          title: nextTitle,
          subtitle: patch.subtitle !== undefined ? patch.subtitle.trim().slice(0, 140) || undefined : it.subtitle,
          kind: nextKind,
          target: nextTarget,
          deck: patch.deck ?? it.deck,
          favorite: patch.favorite ?? it.favorite,
          openMode: patch.openMode ?? it.openMode,
        }
      }),
    )
    return err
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
    resetDefaults,
  }
}
