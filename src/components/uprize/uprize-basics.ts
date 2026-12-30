'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS BASICS — Simple Vendor-Neutral OS Core

   Strips all vendor-specific apps out of UprizeOS so the base operating system
   ships ONLY clean fundamentals — everything else is generated dynamically by
   AI (A2UI v0.9 / MCP-to-UI) on demand or pinned by the user in the Rolodex.
   ═══════════════════════════════════════════════════════════════════════════ */

import type { BasicWindowId } from './uprize-basic-windows'
import type { RolodexItem } from '../os/rolodex-store'
import type { ActivityNode, ActivityVerb } from '@/lib/activity-rings'

export interface UprizeBasicApp {
  id: string
  label: string
  hint: string
  icon: string
  accent: string
  basicWindowId?: BasicWindowId
  url?: string
  nativeUrl?: string
  dynamicPrompt?: string
}

/** Resolve live local loopback URL on sovereign desktop hosts while keeping public web Apache-2.0 clean. */
export function resolveBasicAppUrl(app: Pick<UprizeBasicApp, 'url' | 'nativeUrl'>): string | undefined {
  if (typeof window !== 'undefined' && app.nativeUrl) {
    const h = window.location?.hostname?.toLowerCase() || ''
    if (h === '127.0.0.1' || h === 'localhost' || h === '::1' || h === '[::1]') {
      return app.nativeUrl
    }
  }
  return app.url
}

/** The 10 OS basics shipped out-of-the-box with UprizeOS (first 6 core OS basics + 4 enterprise basics). */
export const UPRIZE_BASIC_APPS: readonly UprizeBasicApp[] = [
  {
    id: 'basic_browser',
    label: 'Browser',
    hint: 'Web browser window',
    icon: '◎',
    accent: '#38BDF8',
    basicWindowId: 'browser',
  },
  {
    id: 'basic_terminal',
    label: 'Terminal',
    hint: 'Interactive shell',
    icon: '>_',
    accent: '#38BDF8',
    basicWindowId: 'terminal',
  },
  {
    id: 'basic_files',
    label: 'Files',
    hint: 'Documents & workspace',
    icon: '▤',
    accent: '#FACC15',
    basicWindowId: 'files',
  },
  {
    id: 'basic_notes',
    label: 'Notes',
    hint: 'AI scratchpad & tasks',
    icon: '◫',
    accent: '#A78BFA',
    dynamicPrompt: 'Open a clean personal notes, checklist, and quick-capture workspace',
  },
  {
    id: 'basic_settings',
    label: 'Settings',
    hint: 'System preferences',
    icon: '◈',
    accent: '#94A3B8',
    basicWindowId: 'settings',
  },
  {
    id: 'basic_artcraft',
    label: 'ArtCraft',
    hint: 'Image & 2D/3D studio',
    icon: '◈',
    accent: '#F472B6',
    url: 'https://getartcraft.com/',
    nativeUrl: 'http://127.0.0.1:12345',
  },
  {
    id: 'basic_zeroauthy',
    label: 'ZeroAuthy',
    hint: 'OIDC / SAML / MFA IdP',
    icon: '◆',
    accent: '#38BDF8',
    basicWindowId: 'zeroauthy',
  },
  {
    id: 'basic_salescompel',
    label: 'SalesCompel',
    hint: 'Open-source CRM',
    icon: '◈',
    accent: '#38BDF8',
    basicWindowId: 'salescompel',
  },
  {
    id: 'basic_proton',
    label: 'Proton Suite',
    hint: 'Sovereign Mail, Pass, Drive, VPN & Lumo',
    icon: '◆',
    accent: '#8B5CF6',
    basicWindowId: 'proton',
  },
  {
    id: 'basic_workos',
    label: 'AitherIdentity',
    hint: 'Enterprise Identity, Trust & OccupySaaS Deploy',
    icon: '▣',
    accent: '#38BDF8',
    basicWindowId: 'workos',
  },
  {
    id: 'basic_occupysaas',
    label: 'Occupy Hydra',
    hint: '10-Headed Hydra Suite (SSO, CRM, Jira, eSign, Wiki, ITSM, HR, Chat, Support, Obs)',
    icon: '⬡',
    accent: '#38BDF8',
    basicWindowId: 'occupysaas',
  },
  {
    id: 'basic_server_manager',
    label: 'Server Manager',
    hint: 'Roles, Solutions, Blueprints, Domain Join & Caddy Ingress',
    icon: '▣',
    accent: '#38BDF8',
    basicWindowId: 'server_manager',
  },
  {
    id: 'basic_a2a_studio',
    label: 'A2A · MCP Studio',
    hint: '16 A2A Agents, 38 MCP-to-UI Tools & 60s Hydra Morning Brief',
    icon: '✦',
    accent: '#38BDF8',
    basicWindowId: 'a2a_studio',
  },
  {
    id: 'basic_platform_command',
    label: 'FAIRIES Platform',
    hint: 'Software Factory, Research Engine, 62 Forge Personas & Silicon Fabric',
    icon: '✦',
    accent: '#F5A642',
    basicWindowId: 'platform_command',
  },
  {
    id: 'basic_connect_workspace',
    label: 'Connect',
    hint: 'Connect Antigravity, Claude Code, Codex, Cursor, Remote MCP, mcp.json & A2A/ACP',
    icon: '⇄',
    accent: '#38BDF8',
    basicWindowId: 'connect_workspace',
  },
]

/** Clean UprizeOS display names for underlying OS window IDs. */
const CLEAN_WINDOW_TITLES: Partial<Record<string, string>> = {
  aitherbrowser: 'Browser',
  aitherone: 'Files',
  terminal: 'Terminal',
  settings: 'Settings',
  shadowbroker: 'Planet Earth',
  ide: 'Code Editor',
  media: 'Media Studio',
  'deep-research': 'Research',
  brain: 'Knowledge',
}

export function cleanWindowTitle(appId: string, fallbackTitle?: string): string {
  if (CLEAN_WINDOW_TITLES[appId]) return CLEAN_WINDOW_TITLES[appId]!
  const raw = fallbackTitle || appId
  return raw
    .replace(/^AitherOS\s*/i, '')
    .replace(/^Aitherium\s*/i, '')
    .replace(/^Aither/i, '')
    .trim() || 'Window'
}

/** Clean vendor-neutral default Rolodex deck (custom user pins are merged automatically). */
export const UPRIZE_DEFAULT_ROLODEX: readonly RolodexItem[] = [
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
    subtitle: 'Local documents & folders',
    kind: 'app',
    target: 'files',
    deck: 'Create',
    favorite: true,
    order: 2,
  },
  {
    id: 'up_basic_earth',
    title: 'Planet Earth',
    subtitle: 'Interactive 3D globe & live feed',
    kind: 'app',
    target: 'earth',
    deck: 'Ops',
    favorite: true,
    order: 3,
  },
  {
    id: 'up_basic_agents',
    title: 'Agents Working',
    subtitle: 'Live agent activity universe',
    kind: 'app',
    target: 'agents',
    deck: 'Ops',
    favorite: true,
    order: 4,
  },
  {
    id: 'up_basic_artcraft',
    title: 'ArtCraft',
    subtitle: 'Fix pictures & visual editor',
    kind: 'url',
    target: 'https://getartcraft.com/',
    deck: 'Create',
    favorite: true,
    order: 5,
  },
  {
    id: 'up_basic_zeroauthy',
    title: 'ZeroAuthy Identity',
    subtitle: 'OccupySaaS OIDC / SAML / MFA provider',
    kind: 'app',
    target: 'zeroauthy',
    deck: 'Ops',
    favorite: true,
    order: 6,
  },
  {
    id: 'up_basic_workos',
    title: 'AitherIdentity · Enterprise Identity & SSO',
    subtitle: 'AitherIdentity · FAIRIES Server + awrun/Comet/AitherZero',
    kind: 'app',
    target: 'workos',
    deck: 'Ops',
    favorite: true,
    order: 7,
  },
  {
    id: 'up_basic_occupysaas',
    title: 'OccupySaaS Business Suite',
    subtitle: 'ZeroAuthy · SalesCompel · Gidora · SignXLine · Sophidora · Servidora',
    kind: 'app',
    target: 'occupysaas',
    deck: 'Ops',
    favorite: true,
    order: 8,
  },
  {
    id: 'up_basic_salescompel',
    title: 'SalesCompel CRM',
    subtitle: 'OccupySaaS open-source CRM & deals',
    kind: 'app',
    target: 'salescompel',
    deck: 'Ops',
    favorite: true,
    order: 9,
  },
  {
    id: 'up_basic_proton',
    title: 'Proton Sovereign Suite',
    subtitle: 'Mail, Bridge, Pass SoD, Drive Escrow, VPN & Lumo AI',
    kind: 'app',
    target: 'proton',
    deck: 'Ops',
    favorite: true,
    order: 10,
  },
  {
    id: 'up_basic_notes',
    title: 'Notes & Tasks',
    subtitle: 'Dynamic AI scratchpad',
    kind: 'app',
    target: 'dynamic:notes',
    deck: 'Create',
    favorite: true,
    order: 11,
  },
  {
    id: 'up_basic_settings',
    title: 'Settings',
    subtitle: 'Display, voice & shell prefs',
    kind: 'app',
    target: 'settings',
    deck: 'Custom',
    favorite: false,
    order: 12,
  },
  {
    id: 'up_basic_server_manager',
    title: 'Server Manager',
    subtitle: 'Roles, Solutions, 1-Click Blueprints, Workstation Join & Caddy Ingress',
    kind: 'app',
    target: 'server_manager',
    deck: 'Ops',
    favorite: true,
    order: 13,
  },
  {
    id: 'up_basic_a2a_studio',
    title: 'A2A · MCP-to-UI Studio',
    subtitle: '14 A2A Agents, Live MCP-to-UI Projector & 60s Hydra Morning Brief',
    kind: 'app',
    target: 'a2a_studio',
    deck: 'Ops',
    favorite: true,
    order: 14,
  },
  {
    id: 'up_basic_platform_command',
    title: 'FAIRIES · Research & Software Platform',
    subtitle: 'Software Factory, Research Engine, 62 Forge Personas & Silicon Fabric',
    kind: 'app',
    target: 'platform_command',
    deck: 'Ops',
    favorite: true,
    order: 15,
  },
  {
    id: 'up_basic_connect_workspace',
    title: 'Connect · Agents & MCP',
    subtitle: 'Antigravity · Claude Code · Codex · Cursor · Remote MCP · mcp.json · A2A/ACP',
    kind: 'app',
    target: 'connect_workspace',
    deck: 'Ops',
    favorite: true,
    order: 16,
  },
]

const VENDOR_TERMS = /\b(aitheros|aitherium|aitherone|aitherbrowser|aithermesh|aitherzeal|gargbot|gobbonet|dark\s*matters|hearth|saga|iris\s*(design\s*)?studio|awsh|awcopilot|lyra|demiurge|plutus|isolde|vera)\b/gi

/** Strips vendor-specific product copy from any text label or prompt. */
export function stripVendorCopy(text: string): string {
  return text
    .replace(/\bAitherBrowser\b/gi, 'Browser')
    .replace(/\bAitherOne\b/gi, 'Files')
    .replace(/\bIris Design Studio\b/gi, 'Visual Studio')
    .replace(/\bIris Studio\b/gi, 'Media Studio')
    .replace(/\bAither World\b/gi, 'Live Space')
    .replace(/\bAitherOS\b/gi, 'UprizeOS')
    .replace(/\bAitherium\b/gi, 'UprizeOS')
    .replace(/\bawsh\b/gi, 'Terminal')
    .replace(/\bawcopilot\b/gi, 'Copilot')
    .replace(/\bLyra\b/gi, 'Research')
    .replace(/\bSaga\b/gi, 'Studio')
    .replace(/\bAither\b/gi, 'AI')
}

function sanitizeNode(n: ActivityNode): ActivityNode {
  const cleanLabel = stripVendorCopy(n.label)
  const cleanHint = stripVendorCopy(n.hint)
  const cleanPrompt = n.prompt ? stripVendorCopy(n.prompt) : undefined
  // Convert vendor-only app shortcuts into dynamic AI app prompts instead
  const blockedAppIds = new Set(['saga', 'media', 'deep-research', 'brain', 'hearth', 'ide'])
  const isBlockedApp = n.kind === 'app' && n.appId && blockedAppIds.has(n.appId)
  return {
    ...n,
    label: cleanLabel,
    hint: cleanHint,
    kind: isBlockedApp ? 'prompt' : n.kind,
    appId: isBlockedApp ? undefined : n.appId,
    prompt: isBlockedApp
      ? cleanPrompt || `Generate a dynamic interactive workspace for ${cleanLabel}`
      : cleanPrompt,
    children: n.children ? n.children.map(sanitizeNode) : undefined,
  }
}

/**
 * Strips vendor-specific app cards from an ActivityVerb so UprizeOS shows
 * pure human activities + simple OS basics + dynamic AI app generation.
 */
export function sanitizeVerbForUprize(verb: ActivityVerb): ActivityVerb {
  const basicByVerb: Record<string, ActivityNode[]> = {
    shop: [
      { id: 'up_app_shop_gen', label: 'Build Comparator', hint: 'Dynamic AI app', icon: '✦', kind: 'prompt', prompt: 'Generate an interactive product comparison matrix with filters and budget slider' },
      { id: 'up_app_shop_br', label: 'Browser', hint: 'Web window', icon: '◎', kind: 'app', appId: 'aitherbrowser' },
    ],
    create: [
      { id: 'up_app_create_art', label: 'ArtCraft', hint: 'Edit images', icon: '◈', kind: 'url', url: 'https://getartcraft.com/' },
      { id: 'up_app_create_term', label: 'Terminal', hint: 'Shell window', icon: '>_', kind: 'app', appId: 'terminal' },
    ],
    research: [
      { id: 'up_app_res_gen', label: 'Research Canvas', hint: 'Dynamic AI dossier', icon: '◎', kind: 'prompt', prompt: 'Generate an interactive cited research workspace with claim verification and source notes' },
      { id: 'up_app_res_br', label: 'Browser', hint: 'Inspect sources', icon: '◎', kind: 'app', appId: 'aitherbrowser' },
    ],
    news: [
      { id: 'up_app_news_earth', label: 'Planet Earth', hint: '3D live globe', icon: '◎', kind: 'app', appId: 'shadowbroker' },
      { id: 'up_app_news_gen', label: 'Live Briefing', hint: 'Dynamic AI feed', icon: '✦', kind: 'prompt', prompt: 'Generate a clean interactive live news briefing with topic filters and priority triage' },
    ],
    watch: [
      { id: 'up_app_watch_gen', label: 'Watch Queue', hint: 'Dynamic AI player', icon: '▶', kind: 'prompt', prompt: 'Generate an interactive Watch Queue app with live streams, watchlist filters, and resume' },
      { id: 'up_app_watch_br', label: 'Browser', hint: 'Full web player', icon: '◎', kind: 'app', appId: 'aitherbrowser' },
    ],
    listen: [
      { id: 'up_app_listen_gen', label: 'Audio Deck', hint: 'Dynamic AI mixer', icon: '◈', kind: 'prompt', prompt: 'Generate an interactive listening deck with focus soundscapes, podcasts, and mood sliders' },
    ],
    read: [
      { id: 'up_app_read_files', label: 'Files', hint: 'Local docs', icon: '▤', kind: 'app', appId: 'aitherone' },
      { id: 'up_app_read_gen', label: 'Reading Digest', hint: 'Dynamic AI reader', icon: '◫', kind: 'prompt', prompt: 'Generate an interactive reading queue and summary digest app' },
    ],
    fix: [
      { id: 'up_app_fix_term', label: 'Terminal', hint: 'Diagnostics shell', icon: '>_', kind: 'app', appId: 'terminal' },
      { id: 'up_app_fix_gen', label: 'Debug Checklist', hint: 'Dynamic AI triage', icon: '▣', kind: 'prompt', prompt: 'Generate an interactive troubleshooting and step-by-step fix checklist app' },
    ],
    locate: [
      { id: 'up_app_loc_earth', label: 'Planet Earth', hint: '3D Globe Explorer', icon: '◎', kind: 'app', appId: 'shadowbroker' },
      { id: 'up_app_loc_gen', label: 'Trip & Map Planner', hint: 'Dynamic AI planner', icon: '✦', kind: 'prompt', prompt: 'Generate an interactive location & route planner with pins and live notes' },
    ],
    social: [
      { id: 'up_app_soc_gen', label: 'Post Composer', hint: 'Dynamic AI drafter', icon: '✦', kind: 'prompt', prompt: 'Generate an interactive social post composer with tone selector and reply queue' },
    ],
    finance: [
      { id: 'up_app_fin_gen', label: 'Budget Studio', hint: 'Dynamic AI planner', icon: '◈', kind: 'prompt', prompt: 'Generate an interactive personal budget and runway calculator with sliders and targets' },
    ],
  }

  return {
    ...verb,
    rolodexApps: basicByVerb[verb.id] || [
      { id: `up_app_${verb.id}_gen`, label: `Generate ${verb.label}`, hint: 'Dynamic AI app', icon: '✦', kind: 'prompt', prompt: `Generate an interactive ${verb.label.toLowerCase()} app tailored to my current workflow` },
    ],
    children: verb.children.map(sanitizeNode),
  }
}

/** Filters Rolodex items to remove vendor-only apps while keeping user Custom pins + OS basics. */
export function mergeCleanRolodexItems(stored: readonly RolodexItem[]): RolodexItem[] {
  const seen = new Set<string>()
  const merged: RolodexItem[] = []

  // Keep user-created custom pins first (anything that isn't a built-in vendor AitherOS card)
  for (const item of stored) {
    const looksVendor =
      VENDOR_TERMS.test(`${item.title} ${item.subtitle || ''} ${item.target}`) &&
      item.deck !== 'Custom'
    VENDOR_TERMS.lastIndex = 0
    if (looksVendor) continue
    const key = `${item.kind}:${item.target}`
    if (seen.has(key)) continue
    seen.add(key)
    merged.push({
      ...item,
      title: stripVendorCopy(item.title),
      subtitle: item.subtitle ? stripVendorCopy(item.subtitle) : undefined,
    })
  }

  for (const def of UPRIZE_DEFAULT_ROLODEX) {
    const key = `${def.kind}:${def.target}`
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(def)
  }

  return merged
}
