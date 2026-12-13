/* ═══════════════════════════════════════════════════════════════════════════
   ACTIVITY RINGS — Shared 11-Verb Telescoping Tree (1:1 parity with awnix)

   Mirrors `D:\aitheros-ui\desktop\linux\awnix_activity_rings.py` so native
   Linux (awnix-radial + awnix-mmo-hotbar), Windows Desk, AitherVeil Desktop,
   Handheld/Fold, and TV 10-foot all render the exact same data model.
   ═══════════════════════════════════════════════════════════════════════════ */

import type { OSAppId } from '@/components/os/app-registry'

export type ActivityNodeKind = 'branch' | 'prompt' | 'app' | 'task' | 'url'
export type ActivityDeckMode = 'suggestions' | 'tasks' | 'apps'
export type ActivityFormFactor = 'desktop' | 'handheld' | 'tv'

export interface ActivityNode {
  id: string
  label: string
  hint: string
  icon: string
  kind: ActivityNodeKind
  prompt?: string
  appId?: OSAppId
  url?: string
  accent?: string
  source?: 'world' | 'personal' | 'task' | 'default'
  children?: ActivityNode[]
}

export interface ActivityVerb {
  id: string
  index: number
  keyHint: string
  label: string
  sub: string
  icon: string
  accent: string
  rolodexDecks: ('Play' | 'Create' | 'Ops' | 'Custom')[]
  rolodexApps: ActivityNode[]
  children: ActivityNode[]
}

export interface ActivityTask {
  id: string
  title: string
  verb: string
  due?: string
  done: boolean
  createdAt: number
}

export interface ActivityDeckSlot {
  key: string
  action: 'dive' | 'exec' | 'app' | 'pop' | 'flip_deck' | 'voice' | 'add_task' | 'noop'
  nodeId: string
  icon: string
  label: string
  desc: string
  accent: string
  active: boolean
  node?: ActivityNode
}

export const ACTIVITY_DECK_MODES: readonly ActivityDeckMode[] = ['suggestions', 'tasks', 'apps']

export const ACTIVITY_DECK_LABELS: Record<ActivityDeckMode, string> = {
  suggestions: 'RING',
  tasks: 'TASKS',
  apps: 'APPS',
}

export const ACTIVITY_VERBS: readonly ActivityVerb[] = [
  {
    id: 'shop',
    index: 1,
    keyHint: '1',
    label: 'Shop',
    sub: 'Compare · Track',
    icon: '◈',
    accent: '#34D399',
    rolodexDecks: ['Custom', 'Ops'],
    rolodexApps: [
      { id: 'app_shop_browser', label: 'AitherBrowser', hint: 'Browse & compare', icon: '🌐', kind: 'app', appId: 'aitherbrowser' },
      { id: 'app_shop_one', label: 'AitherOne', hint: 'Wishlists & budgets', icon: '◫', kind: 'app', appId: 'aitherone' },
    ],
    children: [
      {
        id: 'shop_compare',
        label: 'Compare Deals',
        hint: 'Price + spec matrix',
        icon: '⇄',
        kind: 'branch',
        children: [
          { id: 'shop_compare_tech', label: 'Tech & Gear', hint: 'Best value right now', icon: '⚙', kind: 'prompt', prompt: 'Compare top-rated tech gear deals and specs for what I am researching' },
          { id: 'shop_compare_home', label: 'Home & Desk', hint: 'Ergonomics & setup', icon: '⌂', kind: 'prompt', prompt: 'Compare reliable desk and home hardware options with clear tradeoffs' },
          { id: 'shop_compare_local', label: 'Nearby Pickup', hint: 'In-stock today', icon: '◎', kind: 'prompt', prompt: 'Find local pickup options and prices near me' },
        ],
      },
      { id: 'shop_track', label: 'Track Orders', hint: 'Shipments & returns', icon: '▤', kind: 'prompt', prompt: 'Check my recent order tracking emails and delivery ETAs' },
      { id: 'shop_wishlist', label: 'Saved List', hint: 'Price-drop watch', icon: '★', kind: 'prompt', prompt: 'Review my saved wishlist and flag any price drops' },
      { id: 'shop_receipts', label: 'Receipts', hint: 'Warranty & totals', icon: '◫', kind: 'prompt', prompt: 'Pull my recent purchase receipts and summarize spend' },
    ],
  },
  {
    id: 'create',
    index: 2,
    keyHint: '2',
    label: 'Create',
    sub: 'Make · Edit',
    icon: '✦',
    accent: '#F472B6',
    rolodexDecks: ['Create'],
    rolodexApps: [
      { id: 'app_create_artcraft', label: 'ArtCraft', hint: 'Edit images directly', icon: '✎', kind: 'url', url: 'https://getartcraft.com/' },
      { id: 'app_create_iris', label: 'Iris Studio', hint: 'Media & video forge', icon: '◈', kind: 'app', appId: 'media' },
      { id: 'app_create_one', label: 'AitherOne', hint: 'Docs, slides & canvas', icon: '◫', kind: 'app', appId: 'aitherone' },
      { id: 'app_create_awsh', label: 'awsh Terminal', hint: 'Build with agents', icon: '>_', kind: 'app', appId: 'terminal' },
    ],
    children: [
      {
        id: 'create_image',
        label: 'Make Image',
        hint: 'Draft → ArtCraft',
        icon: '◩',
        kind: 'branch',
        children: [
          { id: 'create_img_concept', label: 'Concept Art', hint: 'Generate + refine', icon: '✦', kind: 'prompt', prompt: 'Generate a high-craft concept image, then let me open it in ArtCraft to edit' },
          { id: 'create_img_diagram', label: 'Diagram / UI', hint: 'Clean visual spec', icon: '▦', kind: 'prompt', prompt: 'Create a crisp architecture diagram or UI mockup' },
          { id: 'create_img_artcraft', label: 'Open ArtCraft', hint: 'Human pixel edits', icon: '✎', kind: 'url', url: 'https://getartcraft.com/' },
        ],
      },
      {
        id: 'create_code',
        label: 'Build Software',
        hint: 'Spec → local agent',
        icon: '>_',
        kind: 'branch',
        children: [
          { id: 'create_code_proto', label: 'Quick Prototype', hint: 'Single-file MVP', icon: '⚡', kind: 'prompt', prompt: 'Scaffold a clean runnable prototype from my description' },
          { id: 'create_code_awsh', label: 'Open awsh', hint: 'Full agent terminal', icon: '>_', kind: 'app', appId: 'terminal' },
        ],
      },
      { id: 'create_doc', label: 'Write Doc', hint: 'Brief, blog or deck', icon: '◫', kind: 'prompt', prompt: 'Draft a clear structured document in AitherOne' },
      { id: 'create_video', label: 'Make Video', hint: 'Iris + voiceover', icon: '▶', kind: 'prompt', prompt: 'Plan and produce a short narrated video in Iris Studio' },
      { id: 'create_audio', label: 'Make Audio', hint: 'Sound & score', icon: '♪', kind: 'prompt', prompt: 'Compose an ambient track or sound effect' },
    ],
  },
  {
    id: 'research',
    index: 3,
    keyHint: '3',
    label: 'Research',
    sub: 'Deep Dive · Cite',
    icon: '◎',
    accent: '#38BDF8',
    rolodexDecks: ['Ops', 'Create'],
    rolodexApps: [
      { id: 'app_res_deep', label: 'Deep Research', hint: 'Lyra cited dossiers', icon: '◎', kind: 'app', appId: 'deep-research' },
      { id: 'app_res_kb', label: 'Knowledge Base', hint: 'Local RAG & brain', icon: '▤', kind: 'app', appId: 'brain' },
      { id: 'app_res_browser', label: 'AitherBrowser', hint: 'Live web inspect', icon: '🌐', kind: 'app', appId: 'aitherbrowser' },
    ],
    children: [
      {
        id: 'res_deep',
        label: 'Cited Brief',
        hint: 'Multi-source dossier',
        icon: '◎',
        kind: 'branch',
        children: [
          { id: 'res_deep_tech', label: 'Tech & Papers', hint: 'arXiv + benchmarks', icon: '◫', kind: 'prompt', prompt: 'Run a cited technical deep dive with primary sources and arXiv links' },
          { id: 'res_deep_market', label: 'Market Radar', hint: 'Competitor matrix', icon: '▤', kind: 'prompt', prompt: 'Build an evidence-backed competitor and product comparison brief' },
          { id: 'res_deep_verify', label: 'Fact-Check', hint: 'Adversarial matrix', icon: '✓', kind: 'prompt', prompt: 'Verify this claim against primary sources with confidence scores' },
        ],
      },
      { id: 'res_memory', label: 'Search My Brain', hint: 'Local RAG recall', icon: '✦', kind: 'prompt', prompt: 'Search my local notes, past sessions, and memory for what I already decided' },
      { id: 'res_eli5', label: 'Explain ELI5', hint: 'Plain-English guide', icon: '◈', kind: 'prompt', prompt: 'Explain this topic simply first, then let me drill into technical depth' },
    ],
  },
  {
    id: 'news',
    index: 4,
    keyHint: '4',
    label: 'News',
    sub: 'World · Wire',
    icon: '◉',
    accent: '#FB7185',
    rolodexDecks: ['Ops'],
    rolodexApps: [
      { id: 'app_news_sb', label: 'ShadowBroker', hint: 'Live OSINT pulse', icon: '◉', kind: 'app', appId: 'shadowbroker' },
      { id: 'app_news_brief', label: 'Today Brief', hint: 'Executive digest', icon: '◫', kind: 'app', appId: 'briefing' },
      { id: 'app_news_agents', label: 'Hera Wire', hint: 'Newsroom agent', icon: '✦', kind: 'app', appId: 'hera' },
    ],
    children: [
      { id: 'news_brief', label: "Today's Brief", hint: '5-bullet signal', icon: '◫', kind: 'prompt', prompt: 'Give me a crisp 5-bullet world and tech briefing with zero fluff' },
      { id: 'news_ai', label: 'AI & Hardware', hint: 'Models & silicon', icon: '⚡', kind: 'prompt', prompt: 'What actually shipped in AI, local models, and hardware in the last 24 hours?' },
      { id: 'news_world', label: 'World Pulse', hint: 'ShadowBroker live', icon: '◉', kind: 'app', appId: 'shadowbroker' },
      { id: 'news_markets', label: 'Markets Wire', hint: 'Macro & movers', icon: '▤', kind: 'prompt', prompt: 'Summarize today’s major market moves and macro headlines' },
    ],
  },
  {
    id: 'watch',
    index: 5,
    keyHint: '5',
    label: 'Watch',
    sub: 'Streams · Video',
    icon: '▶',
    accent: '#00E5FF',
    rolodexDecks: ['Play', 'Create'],
    rolodexApps: [
      { id: 'app_watch_browser', label: 'AitherBrowser', hint: 'Full web player', icon: '🌐', kind: 'app', appId: 'aitherbrowser' },
      { id: 'app_watch_media', label: 'Media Deck', hint: 'Local & fleet video', icon: '▶', kind: 'app', appId: 'media' },
    ],
    children: [
      {
        id: 'watch_live',
        label: 'Live Streams',
        hint: 'Space · Tech · Twitch',
        icon: '◉',
        kind: 'branch',
        children: [
          { id: 'watch_nasa', label: 'NASA Launch Live', hint: 'Spaceflight stream', icon: '✦', kind: 'prompt', prompt: 'Find and open any live NASA or rocket launch stream right now' },
          { id: 'watch_twitch', label: 'Twitch Live', hint: 'Followed channels', icon: '▶', kind: 'prompt', prompt: 'Show live Twitch streams matching my interests' },
          { id: 'watch_news_live', label: 'Live News TV', hint: 'Multi-network', icon: '◉', kind: 'prompt', prompt: 'Pull up live news broadcasts I can switch between' },
        ],
      },
      {
        id: 'watch_creators',
        label: 'Creator Feeds',
        hint: 'Latest from subs',
        icon: '★',
        kind: 'branch',
        children: [
          { id: 'watch_yt_today', label: "Today's Uploads", hint: 'Personalized feed', icon: '▶', kind: 'prompt', prompt: 'Check today’s latest YouTube uploads from creators I follow' },
          { id: 'watch_tech_talks', label: 'Tech & Demos', hint: 'Deep builds', icon: '⚙', kind: 'prompt', prompt: 'Find the best new engineering demos and hardware teardowns this week' },
        ],
      },
      { id: 'watch_top10', label: 'Trending Top 10', hint: 'Movies & shows', icon: '▤', kind: 'prompt', prompt: 'Show what is trending in movies and shows tonight based on my taste' },
      { id: 'watch_scifi', label: 'Sci-Fi & Anime', hint: 'Continue watching', icon: '◈', kind: 'prompt', prompt: 'Pick up my sci-fi or anime watchlist right where I left off' },
    ],
  },
  {
    id: 'listen',
    index: 6,
    keyHint: '6',
    label: 'Listen',
    sub: 'Audio · Voice',
    icon: '♪',
    accent: '#B88EE5',
    rolodexDecks: ['Play', 'Create'],
    rolodexApps: [
      { id: 'app_listen_comms', label: 'Voice & Comms', hint: 'Talk with Aither', icon: '◉', kind: 'app', appId: 'comms' },
      { id: 'app_listen_media', label: 'Media & Audio', hint: 'Sound & mixes', icon: '♫', kind: 'app', appId: 'media' },
    ],
    children: [
      { id: 'listen_focus', label: 'Focus Mix', hint: 'Deep-work sound', icon: '♪', kind: 'prompt', prompt: 'Start a low-distraction focus soundscape for deep work' },
      { id: 'listen_brief', label: 'Audio Briefing', hint: 'Speak today’s brief', icon: '◉', kind: 'prompt', prompt: 'Read today’s executive briefing aloud' },
      { id: 'listen_podcasts', label: 'Podcasts', hint: 'New episodes', icon: '▤', kind: 'prompt', prompt: 'Find new podcast episodes on AI, engineering, and systems' },
      { id: 'listen_queue', label: 'Read Queue', hint: 'Turn articles to voice', icon: '◎', kind: 'prompt', prompt: 'Queue my saved articles for spoken playback' },
    ],
  },
  {
    id: 'read',
    index: 7,
    keyHint: '7',
    label: 'Read',
    sub: 'Docs · Mail · KB',
    icon: '◫',
    accent: '#4ADE80',
    rolodexDecks: ['Create', 'Ops'],
    rolodexApps: [
      { id: 'app_read_one', label: 'AitherOne', hint: 'Docs & knowledge', icon: '◫', kind: 'app', appId: 'aitherone' },
      { id: 'app_read_docs', label: 'Docs', hint: 'Manuals & specs', icon: '▤', kind: 'app', appId: 'docs' },
      { id: 'app_read_notes', label: 'Notes', hint: 'Scratchpad', icon: '✎', kind: 'app', appId: 'notes' },
    ],
    children: [
      { id: 'read_inbox', label: 'Triage Inbox', hint: 'Urgent mail first', icon: '✉', kind: 'prompt', prompt: 'Summarize my unread AitherMail inbox and highlight anything needing a reply' },
      { id: 'read_saved', label: 'Saved Queue', hint: 'Articles & papers', icon: '★', kind: 'prompt', prompt: 'Show my saved reading list and summarize the top item' },
      { id: 'read_notes', label: 'Recent Notes', hint: 'Scratchpad & docs', icon: '◫', kind: 'app', appId: 'notes' },
      { id: 'read_docs', label: 'Platform Docs', hint: 'Guides & specs', icon: '◈', kind: 'app', appId: 'docs' },
    ],
  },
  {
    id: 'fix',
    index: 8,
    keyHint: '8',
    label: 'Fix',
    sub: 'Debug · Repair',
    icon: '⚙',
    accent: '#F59E0B',
    rolodexDecks: ['Ops', 'Create'],
    rolodexApps: [
      { id: 'app_fix_awsh', label: 'awsh Terminal', hint: 'Agent debugger', icon: '>_', kind: 'app', appId: 'terminal' },
      { id: 'app_fix_services', label: 'Services', hint: 'Health & diagnostics', icon: '✓', kind: 'app', appId: 'services' },
      { id: 'app_fix_artcraft', label: 'ArtCraft', hint: 'Fix a picture', icon: '✎', kind: 'url', url: 'https://getartcraft.com/' },
      { id: 'app_fix_control', label: 'Control Center', hint: 'Fleet · GPU · Mesh', icon: '⚙', kind: 'app', appId: 'control' },
    ],
    children: [
      {
        id: 'fix_system',
        label: 'Fix This Box',
        hint: 'Audio · Net · GPU',
        icon: '⚙',
        kind: 'branch',
        children: [
          { id: 'fix_sys_services', label: 'Service Health', hint: 'Check all daemons', icon: '✓', kind: 'app', appId: 'services' },
          { id: 'fix_sys_net', label: 'Mesh & Network', hint: 'Nodes & latency', icon: '◉', kind: 'app', appId: 'netmon' },
          { id: 'fix_sys_gpu', label: 'GPU & Models', hint: 'VRAM & local router', icon: '⚡', kind: 'prompt', prompt: 'Check local GPU memory, active models, and fix any stalled inference service' },
        ],
      },
      { id: 'fix_code', label: 'Debug Code', hint: 'Failing tests & diffs', icon: '>_', kind: 'prompt', prompt: 'Inspect the failing test or error in my active repo and propose a verified fix' },
      { id: 'fix_picture', label: 'Fix a Picture', hint: 'Open in ArtCraft', icon: '✎', kind: 'url', url: 'https://getartcraft.com/' },
      { id: 'fix_tasks', label: 'Triage Backlog', hint: 'Open tasks & cards', icon: '▤', kind: 'app', appId: 'decisions' },
    ],
  },
  {
    id: 'locate',
    index: 9,
    keyHint: '9',
    label: 'Locate',
    sub: 'Files · Devices',
    icon: '⌖',
    accent: '#60A5FA',
    rolodexDecks: ['Ops'],
    rolodexApps: [
      { id: 'app_loc_files', label: 'Files', hint: 'On-device & Strata', icon: '▤', kind: 'app', appId: 'my-files' },
      { id: 'app_loc_clip', label: 'Clipboard', hint: 'Synced history', icon: '◫', kind: 'app', appId: 'clipboard' },
      { id: 'app_loc_mesh', label: 'NetMon', hint: 'Fleet & laptops', icon: '◉', kind: 'app', appId: 'netmon' },
    ],
    children: [
      { id: 'loc_files', label: 'Find a File', hint: 'Local + Strata', icon: '▤', kind: 'app', appId: 'my-files' },
      { id: 'loc_clip', label: 'Clipboard History', hint: 'Recent copies', icon: '◫', kind: 'app', appId: 'clipboard' },
      { id: 'loc_mesh', label: 'Fleet Nodes', hint: 'Spark · 5090 · Laptops', icon: '◉', kind: 'prompt', prompt: 'Show live status and latency for all my AitherMesh devices' },
      { id: 'loc_place', label: 'Places & Maps', hint: 'Nearby & routes', icon: '⌖', kind: 'prompt', prompt: 'Help me locate a place, address, or route' },
    ],
  },
  {
    id: 'social',
    index: 10,
    keyHint: '0',
    label: 'Social',
    sub: 'Chat · Crew',
    icon: '◌',
    accent: '#8B5CF6',
    rolodexDecks: ['Ops', 'Play'],
    rolodexApps: [
      { id: 'app_soc_dm', label: 'Direct Messages', hint: 'AitherChat DMs', icon: '✦', kind: 'app', appId: 'dm' },
      { id: 'app_soc_relay', label: 'Relay Commons', hint: 'Live channels', icon: '◉', kind: 'app', appId: 'relay' },
      { id: 'app_soc_comms', label: 'Comms Hub', hint: 'Unified threads', icon: '◌', kind: 'app', appId: 'comms' },
    ],
    children: [
      { id: 'soc_dms', label: 'Unread Messages', hint: 'Catch up fast', icon: '◌', kind: 'prompt', prompt: 'Summarize my unread messages across AitherChat and Relay' },
      { id: 'soc_draft', label: 'Draft a Post', hint: 'Clean plain text', icon: '✎', kind: 'prompt', prompt: 'Help me draft a sharp social post or reply with zero fluff' },
      { id: 'soc_decisions', label: 'Decision Cards', hint: 'Pending approvals', icon: '✓', kind: 'app', appId: 'decisions' },
      { id: 'soc_crew', label: 'Ping Agent Crew', hint: 'Atlas · Demi · Lyra', icon: '✦', kind: 'app', appId: 'agent-life' },
    ],
  },
  {
    id: 'finance',
    index: 11,
    keyHint: '-',
    label: 'Finance',
    sub: 'Budget · Tax',
    icon: '◇',
    accent: '#FACC15',
    rolodexDecks: ['Ops'],
    rolodexApps: [
      { id: 'app_fin_tax', label: 'Tax Desk', hint: '1040 & deductions', icon: '◫', kind: 'app', appId: 'taxdesk' },
      { id: 'app_fin_one', label: 'AitherOne', hint: 'Budgets & sheets', icon: '▦', kind: 'app', appId: 'aitherone' },
      { id: 'app_fin_calc', label: 'Calculator', hint: 'Quick math', icon: '◈', kind: 'app', appId: 'calculator' },
    ],
    children: [
      { id: 'fin_spend', label: 'Spend Snapshot', hint: 'This month’s burn', icon: '◇', kind: 'prompt', prompt: 'Summarize my recent spending, subscriptions, and any anomalies' },
      { id: 'fin_bills', label: 'Upcoming Bills', hint: 'Due this week', icon: '▤', kind: 'prompt', prompt: 'List upcoming bills, renewals, and invoices due soon' },
      { id: 'fin_tax', label: 'Tax Prep', hint: 'Deductions & docs', icon: '◫', kind: 'app', appId: 'taxdesk' },
      { id: 'fin_compute', label: 'Compute Spend', hint: '$0 local vs cloud', icon: '⚡', kind: 'prompt', prompt: 'Show my local vs cloud AI spend and verify sovereign $0 routing is active' },
    ],
  },
]

export function walkActivityPath(
  verb: ActivityVerb,
  path: readonly string[],
  tasks: readonly ActivityTask[] = [],
  liveExtras: readonly ActivityNode[] = [],
): {
  breadcrumb: { id: string; label: string }[]
  ringNodes: ActivityNode[]
  depth: number
} {
  const breadcrumb: { id: string; label: string }[] = [{ id: verb.id, label: verb.label }]
  const verbTasks: ActivityNode[] = tasks
    .filter((t) => !t.done && t.verb === verb.id)
    .slice(0, 4)
    .map((t) => ({
      id: t.id,
      label: t.title,
      hint: t.due ? `Task · ${t.due}` : 'Pinned task',
      icon: '✓',
      kind: 'task' as const,
      source: 'task' as const,
      prompt: `Help me complete my task: ${t.title}`,
      accent: '#34D399',
    }))

  let currentPool: ActivityNode[] = [...verbTasks, ...liveExtras, ...verb.children]
  for (const seg of path) {
    const next = currentPool.find((n) => n.id === seg)
    if (!next || !next.children || next.children.length === 0) break
    breadcrumb.push({ id: next.id, label: next.label })
    currentPool = next.children
  }
  return {
    breadcrumb,
    ringNodes: currentPool,
    depth: breadcrumb.length - 1,
  }
}

export function buildActivityDeckSlots(params: {
  verb: ActivityVerb
  ringNodes: readonly ActivityNode[]
  tasks: readonly ActivityTask[]
  extraApps?: readonly ActivityNode[]
  deckMode: ActivityDeckMode
  depth: number
}): ActivityDeckSlot[] {
  const { verb, ringNodes, tasks, extraApps = [], deckMode, depth } = params
  const slots: ActivityDeckSlot[] = []

  if (deckMode === 'suggestions') {
    for (const node of ringNodes.slice(0, 8)) {
      const isBranch = Boolean(node.children && node.children.length > 0)
      slots.push({
        key: `F${slots.length + 1}`,
        action: isBranch ? 'dive' : node.kind === 'app' || node.kind === 'url' ? 'app' : 'exec',
        nodeId: node.id,
        icon: node.icon,
        label: node.label,
        desc: `${node.label} — ${node.hint}`,
        accent: node.accent || verb.accent,
        active: isBranch,
        node,
      })
    }
  } else if (deckMode === 'tasks') {
    const activeTasks = tasks.filter((t) => !t.done)
    const sorted = [
      ...activeTasks.filter((t) => t.verb === verb.id),
      ...activeTasks.filter((t) => t.verb !== verb.id),
    ]
    for (const t of sorted.slice(0, 7)) {
      const tNode: ActivityNode = {
        id: t.id,
        label: t.title,
        hint: `[${t.verb.toUpperCase()}] Task`,
        icon: '✓',
        kind: 'task',
        prompt: `Help me complete my task: ${t.title}`,
        accent: '#34D399',
      }
      slots.push({
        key: `F${slots.length + 1}`,
        action: 'exec',
        nodeId: t.id,
        icon: '✓',
        label: t.title,
        desc: `[${t.verb.toUpperCase()}] ${t.title}`,
        accent: t.verb === verb.id ? '#34D399' : '#94A3B8',
        active: t.verb === verb.id,
        node: tNode,
      })
    }
    slots.push({
      key: `F${slots.length + 1}`,
      action: 'add_task',
      nodeId: '_add_task',
      icon: '+',
      label: 'Add Task',
      desc: `Capture a quick task under ${verb.label}`,
      accent: '#00E5FF',
      active: false,
    })
  } else {
    const seen = new Set<string>()
    const mergedApps = [...verb.rolodexApps, ...extraApps].filter((a) => {
      if (seen.has(a.id)) return false
      seen.add(a.id)
      return true
    })
    for (const app of mergedApps.slice(0, 8)) {
      slots.push({
        key: `F${slots.length + 1}`,
        action: 'app',
        nodeId: app.id,
        icon: app.icon,
        label: app.label,
        desc: `Open real app: ${app.label} — ${app.hint}`,
        accent: '#FACC15',
        active: true,
        node: app,
      })
    }
  }

  while (slots.length < 8) {
    slots.push({
      key: `F${slots.length + 1}`,
      action: 'noop',
      nodeId: `_empty_${slots.length}`,
      icon: '·',
      label: '—',
      desc: 'Empty slot',
      accent: '#475569',
      active: false,
    })
  }

  if (depth > 0) {
    slots.push({
      key: 'F9',
      action: 'pop',
      nodeId: '_pop',
      icon: '↩',
      label: 'Back Ring',
      desc: 'Pop back one ring (Backspace)',
      accent: '#FBBF24',
      active: false,
    })
  } else {
    const nextIdx = (ACTIVITY_DECK_MODES.indexOf(deckMode) + 1) % ACTIVITY_DECK_MODES.length
    const nextMode = ACTIVITY_DECK_MODES[nextIdx]
    slots.push({
      key: 'F9',
      action: 'flip_deck',
      nodeId: '_flip',
      icon: '⇅',
      label: `→ ${ACTIVITY_DECK_LABELS[nextMode]}`,
      desc: `Flip vertical deck to ${ACTIVITY_DECK_LABELS[nextMode]}`,
      accent: '#94A3B8',
      active: false,
    })
  }

  slots.push({
    key: 'F10',
    action: 'voice',
    nodeId: '_voice',
    icon: '◉',
    label: 'Ask Voice',
    desc: `Speak to Aither in ${verb.label} context (V)`,
    accent: '#00E5FF',
    active: true,
  })

  return slots.slice(0, 10)
}
