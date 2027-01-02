/**
 * Canonical Aitherium, OccupySaaS & openAW Ecosystem App Catalog (Apache-2.0).
 *
 * Hydrates live from openAW `/api/store/apps` via `openawFetch` (so signed-in
 * workspace installs and third-party seller apps sync automatically), while
 * providing the full first-party app catalog as zero-latency baseline so no OS
 * tier (HearthOS, AitherOS, UprizeOS, FAIRIES) ever shows an empty App Store.
 */

import { openawFetch } from '@/components/uprize/openaw-cloud-bridge'

export interface EcosystemAppItem {
  slug: string
  icon: string
  name: string
  tagline: string
  category: string
  priceLabel: string
  launchUrl: string
  shopUrl?: string
  version?: string
  tiers?: ReadonlyArray<'hearth' | 'aitheros' | 'uprizeos' | 'fairies'>
  installed?: boolean
  custom?: boolean
}

export const CANONICAL_ECOSYSTEM_APPS: ReadonlyArray<EcosystemAppItem> = [
  {
    slug: 'aitherone',
    icon: 'A1',
    name: 'AitherOne',
    tagline: 'Docs, notebooks, and databases your agents can edit with you.',
    category: 'Productivity',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/one',
    tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'grantdesk',
    icon: 'GD',
    name: 'GrantDesk',
    tagline: 'Finds grants for nonprofits, checks 501(c)(3) eligibility & drafts proposals.',
    category: 'Nonprofit',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/grants',
    tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'business-desk',
    icon: 'BD',
    name: 'Aither Workspace Desk',
    tagline: 'Open-source AI staff, docs, tasks, and managed agent twins in one desk.',
    category: 'Operations',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__os__',
    tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'mesh-beam',
    icon: 'MB',
    name: 'Mesh & Beam',
    tagline: 'Sovereign AitherMesh control plane, awbeam 4K remote desktop & awtunnel.',
    category: 'Operations',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__mesh__',
    tiers: ['aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'aitherbrowser',
    icon: 'AB',
    name: 'AitherBrowser',
    tagline: 'Sovereign agent-ready browser workspace with private reading & tab capture.',
    category: 'Productivity',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__browser__',
    tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'aithernexus',
    icon: 'NX',
    name: 'AitherNexus',
    tagline: 'Sovereign knowledge graph, semantic RAG vault & cited workspace memory.',
    category: 'Research',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__nexus__',
    tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'aithersense',
    icon: 'SN',
    name: 'AitherSense',
    tagline: 'Live affect telemetry, pain signals & autonomous circuit breakers.',
    category: 'Intelligence',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__sense__',
    tiers: ['aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'aitherchat',
    icon: 'AC',
    name: 'AitherChat',
    tagline: 'Sovereign AI chat & OpenAI-compatible local/mesh inference console.',
    category: 'Intelligence',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__chat__',
    tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'aitheraeon',
    icon: 'AE',
    name: 'AitherAeon',
    tagline: 'Custom agent runtime, multi-agent council & scheduled wake workflows.',
    category: 'Intelligence',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__aeon__',
    tiers: ['aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'awsh',
    icon: '>_',
    name: 'awsh Terminals',
    tagline: 'Multi-harness coding shell driving Aither, Claude Code, Codex & Gemini.',
    category: 'Developer',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__terminals__',
    tiers: ['aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'aitheros-online',
    icon: 'AO',
    name: 'AitherOS Online',
    tagline: 'Living Desktop shell bridging HearthOS, AitherOS, UprizeOS & FAIRIES.',
    category: 'Operations',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__os__',
    tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'aither-strata',
    icon: 'ST',
    name: 'AitherStrata',
    tagline: 'Sovereign Files, Vault & Lockbox storage across your devices and mesh.',
    category: 'Storage',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__os__&osapp=strata',
    tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'aither-studio',
    icon: 'IR',
    name: 'AitherStudio (Iris & Eusyra)',
    tagline: 'Creative Studio, image/video/3D media forge & live app builder.',
    category: 'Developer',
    priceLabel: 'Free',
    launchUrl: 'https://studio.aitherium.com/',
    tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'aither-mail',
    icon: 'ML',
    name: 'AitherMail',
    tagline: 'Unified sovereign mailbox with Proton Bridge sync & Decision triage.',
    category: 'Collaboration',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__os__&osapp=mail',
    tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'zeroauthy',
    icon: 'ZA',
    name: 'ZeroAuthy IdP',
    tagline: 'Clean-room Apache-2.0 OIDC, SAML, Passkeys & MFA identity provider.',
    category: 'OccupySaaS',
    priceLabel: 'Free',
    launchUrl: 'https://zeroauthy.aitherium.com/admin/',
    tiers: ['aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'salescompel',
    icon: 'SC',
    name: 'SalesCompel CRM',
    tagline: 'Open-source sovereign CRM, deals pipeline & Salesforce import.',
    category: 'OccupySaaS',
    priceLabel: 'Free',
    launchUrl: 'https://crm.aitherium.com/',
    tiers: ['uprizeos', 'fairies', 'aitheros'],
  },
  {
    slug: 'gidora',
    icon: 'GI',
    name: 'Gidora Issues',
    tagline: 'Agile issue tracker, sprint boards & automated PR triage.',
    category: 'OccupySaaS',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__tasks__',
    tiers: ['aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'servidora',
    icon: 'SV',
    name: 'Servidora ITSM',
    tagline: 'IT service desk, incident queues & SLA workflow automation.',
    category: 'OccupySaaS',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__servidora__',
    tiers: ['uprizeos', 'fairies'],
  },
  {
    slug: 'sophidora',
    icon: 'SO',
    name: 'Sophidora Wiki',
    tagline: 'Team knowledge base, runbooks & living company documentation.',
    category: 'OccupySaaS',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__sophidora__',
    tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'whisperwell',
    icon: 'WW',
    name: 'Whisperwell Chat',
    tagline: 'Encrypted team channels, agent streams & workspace messaging.',
    category: 'OccupySaaS',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__whisperwell__',
    tiers: ['hearth', 'aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'serenehr',
    icon: 'HR',
    name: 'SereneHR People',
    tagline: 'People directory, onboarding checklists, PTO & team ops.',
    category: 'OccupySaaS',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__serenehr__',
    tiers: ['uprizeos', 'fairies'],
  },
  {
    slug: 'hydra-ops',
    icon: 'HO',
    name: 'Ops Autopilot & Morning Brief',
    tagline: '60-second T0/T1/T2 executive command brief & Decision Cards.',
    category: 'OccupySaaS',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__hydra_ops__',
    tiers: ['uprizeos', 'fairies'],
  },
  {
    slug: 'uprize-roles',
    icon: 'UR',
    name: 'UprizeOS Sovereign Roles',
    tagline: 'Policy roles, fleet baselines & enterprise workstation governance.',
    category: 'OccupySaaS',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__uprize_roles__',
    tiers: ['uprizeos', 'fairies'],
  },
  {
    slug: 'greetwell',
    icon: 'GW',
    name: 'Greetwell Support & Scheduling',
    tagline: 'Customer support inbox, bookings & $0 local AI triage.',
    category: 'OccupySaaS',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__greetwell__',
    tiers: ['uprizeos', 'fairies'],
  },
  {
    slug: 'datawell',
    icon: 'DW',
    name: 'DataWell Lakehouse & BI',
    tagline: 'SQL analytics, forms, monitors & live operational telemetry.',
    category: 'OccupySaaS',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__datawell__',
    tiers: ['aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'signxline',
    icon: 'SX',
    name: 'SignXLine eSign',
    tagline: 'Sovereign document signing, audit trails & approval envelopes.',
    category: 'OccupySaaS',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/#c=__docs__',
    tiers: ['hearth', 'uprizeos', 'fairies'],
  },
  {
    slug: 'aitherium-workforce',
    icon: 'WF',
    name: 'Aitherium Workforce (12 AgentPacks)',
    tagline: '12 autonomous departmental AgentPacks with Decision Card approval gates.',
    category: 'Operations',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/workforce',
    tiers: ['aitheros', 'uprizeos', 'fairies'],
  },
  {
    slug: 'business-pilot',
    icon: 'BP',
    name: 'BusinessPilot',
    tagline: 'Local-first autonomous business operations loop at $0 cloud spend.',
    category: 'Operations',
    priceLabel: 'Free',
    launchUrl: 'https://www.openaw.org/workforce#business-pilot',
    tiers: ['uprizeos', 'fairies'],
  },
  {
    slug: 'taxdesk',
    icon: 'TX',
    name: 'TaxDesk Sovereign',
    tagline: 'Private local-first tax prep, receipt extraction & Schedule C/1040 review.',
    category: 'Finance',
    priceLabel: 'AitherShop',
    launchUrl: 'https://www.openaw.org/store',
    tiers: ['hearth', 'uprizeos'],
  },
  {
    slug: 'plutus',
    icon: 'PL',
    name: 'Plutus Treasury & Finance',
    tagline: 'Portfolio intelligence, cashflow modeling & financial briefing desk.',
    category: 'Finance',
    priceLabel: 'AitherShop',
    launchUrl: 'https://plutus.aitherium.com/',
    tiers: ['hearth', 'uprizeos', 'fairies'],
  },
  {
    slug: 'darkmatter',
    icon: 'DM',
    name: 'DarkMatter 3D World Engine',
    tagline: 'Real-time 3D VRM avatars, Kimodo mocap & interactive worlds.',
    category: 'Creative',
    priceLabel: 'Free',
    launchUrl: 'https://aitherium.com/?app=darkmatters',
    tiers: ['hearth', 'aitheros', 'fairies'],
  },
]

const INSTALLED_STORAGE_KEY = 'aither_ecosystem_installed_v1'
const CUSTOM_STORAGE_KEY = 'aither_ecosystem_custom_apps_v1'

export function loadLocalInstalledSlugs(): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(INSTALLED_STORAGE_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(arr) ? arr.map((x) => String(x)) : [])
  } catch {
    return new Set()
  }
}

export function saveLocalInstalledSlugs(slugs: Set<string>): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(INSTALLED_STORAGE_KEY, JSON.stringify(Array.from(slugs)))
  } catch {
    /* ignore quota */
  }
}

export function loadLocalCustomApps(): EcosystemAppItem[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(CUSTOM_STORAGE_KEY)
    const arr = raw ? JSON.parse(raw) : []
    if (!Array.isArray(arr)) return []
    return arr.filter((x) => x && typeof x.slug === 'string' && typeof x.name === 'string') as EcosystemAppItem[]
  } catch {
    return []
  }
}

export function addLocalCustomApp(input: {
  name: string
  url: string
  category?: string
  tagline?: string
}): EcosystemAppItem | null {
  const name = input.name.trim().slice(0, 64)
  const url = input.url.trim()
  if (!name || !/^(https:\/\/|http:\/\/localhost|http:\/\/127\.0\.0\.1|\/)/i.test(url)) return null
  const slug = `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32)}-${Date.now().toString(36).slice(-4)}`
  const icon = name
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'AP'
  const item: EcosystemAppItem = {
    slug,
    icon,
    name,
    tagline: (input.tagline || '').trim().slice(0, 140) || `Custom pinned app (${url})`,
    category: (input.category || 'Custom').trim() || 'Custom',
    priceLabel: 'Custom',
    launchUrl: url,
    installed: true,
    custom: true,
  }
  const existing = loadLocalCustomApps()
  const next = [item, ...existing.filter((x) => x.launchUrl !== url)].slice(0, 48)
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }
  const inst = loadLocalInstalledSlugs()
  inst.add(slug)
  saveLocalInstalledSlugs(inst)
  return item
}

function normalizeLaunchUrl(raw: string): string {
  const u = String(raw || '').trim()
  if (!u) return 'https://www.openaw.org/store'
  if (/^https?:\/\//i.test(u)) return u
  if (u.startsWith('/')) return `https://www.openaw.org${u}`
  return `https://www.openaw.org/${u}`
}

export async function fetchEcosystemAppsCatalog(): Promise<{
  apps: EcosystemAppItem[]
  live: boolean
  workspaceSlug: string
}> {
  const localInstalled = loadLocalInstalledSlugs()
  const customApps = loadLocalCustomApps()
  const bySlug = new Map<string, EcosystemAppItem>()

  for (const app of CANONICAL_ECOSYSTEM_APPS) {
    bySlug.set(app.slug, { ...app, installed: localInstalled.has(app.slug) })
  }
  for (const app of customApps) {
    bySlug.set(app.slug, { ...app, installed: true, custom: true })
  }

  let live = false
  let workspaceSlug = ''
  try {
    const res = await openawFetch<{
      apps?: Array<Record<string, unknown>>
      active_workspace?: { slug?: string } | null
    }>('/api/store/apps', { method: 'GET', timeoutMs: 4500 })
    if (res.ok && Array.isArray(res.data?.apps) && res.data.apps.length > 0) {
      live = true
      workspaceSlug = String(res.data.active_workspace?.slug || '')
      for (const raw of res.data.apps) {
        const slug = String(raw.slug || '').trim()
        if (!slug) continue
        const prev = bySlug.get(slug)
        const remoteInstalled = Boolean(raw.install || raw.installed)
        if (remoteInstalled) localInstalled.add(slug)
        bySlug.set(slug, {
          slug,
          icon: String(raw.icon || prev?.icon || slug.slice(0, 2).toUpperCase()),
          name: String(raw.name || prev?.name || slug),
          tagline: String(raw.tagline || raw.description || prev?.tagline || ''),
          category: String(raw.category || prev?.category || 'Apps'),
          priceLabel: String(raw.price_label || prev?.priceLabel || 'Free'),
          launchUrl: normalizeLaunchUrl(String(raw.launch_url || prev?.launchUrl || '')),
          shopUrl: raw.shop_url ? normalizeLaunchUrl(String(raw.shop_url)) : prev?.shopUrl,
          version: raw.version ? String(raw.version) : prev?.version,
          tiers: prev?.tiers,
          installed: remoteInstalled || localInstalled.has(slug),
          custom: prev?.custom,
        })
      }
      saveLocalInstalledSlugs(localInstalled)
    }
  } catch {
    /* keep canonical fallback */
  }

  return { apps: Array.from(bySlug.values()), live, workspaceSlug }
}

export async function installEcosystemApp(
  slug: string,
  workspaceSlug?: string,
): Promise<{ ok: boolean; remoteSynced: boolean; message: string }> {
  const clean = String(slug || '').trim()
  if (!clean) return { ok: false, remoteSynced: false, message: 'Missing app slug' }
  const inst = loadLocalInstalledSlugs()
  inst.add(clean)
  saveLocalInstalledSlugs(inst)

  try {
    const res = await openawFetch<{ ok?: boolean; error?: string }>('/api/store/install', {
      method: 'POST',
      body: { app_id: clean, slug: clean, workspace_id: workspaceSlug || 'local' },
      timeoutMs: 5000,
    })
    if (res.ok) {
      return { ok: true, remoteSynced: true, message: `Installed ${clean} into Workspace & OS` }
    }
  } catch {
    /* local install still succeeded */
  }
  return { ok: true, remoteSynced: false, message: `Installed ${clean} into local OS` }
}
