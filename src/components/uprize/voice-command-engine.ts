'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   VOICE + KEYBOARD INTENT ENGINE — Deterministic <15ms Shell Parser + STT/TTS

   Two-tier routing so UprizeOS feels instant and hands-free:
     1. Deterministic OS Shell Commands (<15ms, zero LLM round-trip):
        open browser/terminal/files/settings/artcraft/earth/agents/rolodex/
        radial/copilot, workspace 1..4, close/maximize/minimize, show desktop,
        zen/power mode, 1M particles, sculpt, morph, pin task, click F1–F10,
        embed MCP-to-UI URL.
     2. Everything else → Dynamic AI UI Generation (`generate_ui`), spawning
        or updating a real interactive A2UI v0.9 OS window!
   ═══════════════════════════════════════════════════════════════════════════ */

import type { BasicWindowId } from './uprize-basic-windows'
import type { ActionBarLane } from './adaptive-action-bar'
import type { OsTierId } from '@/lib/context-envelope'

export type ShellIntent =
  | { kind: 'open_app'; appId: BasicWindowId; label: string }
  | { kind: 'open_url'; url: string; label: string }
  | { kind: 'open_mcp_ui'; url: string; title: string }
  | { kind: 'workspace'; index: 1 | 2 | 3 | 4 }
  | {
      kind: 'toggle_overlay'
      overlay: 'rolodex' | 'radial' | 'copilot' | 'earth' | 'onboarding' | 'extensions' | 'backends' | 'brain' | 'xr'
      tab?: 'demo' | 'tour' | 'download' | 'occupysaas' | 'urbot' | 'controls'
      force?: boolean
    }
  | { kind: 'window_action'; action: 'close' | 'maximize' | 'minimize' | 'show_desktop' }
  | { kind: 'focus_agent'; agent: string | null }
  | { kind: 'swarm'; action: 'density_1m' | 'density_524k' | 'density_262k' | 'morph' | 'sculpt' }
  | { kind: 'shell_mode'; mode: 'hydra' | 'zen' | 'workspace' | 'power' }
  | { kind: 'pin_task'; title: string }
  | { kind: 'trigger_slot'; index: number }
  | { kind: 'select_verb'; verbId: string }
  | { kind: 'os_control'; controlId: string; params: Record<string, unknown>; label: string }
  | { kind: 'os_tier'; tier: OsTierId }
  | { kind: 'action_bar'; op: 'select_lane' | 'next_lane' | 'prev_lane' | 'next_deck' | 'prev_deck'; lane?: ActionBarLane }
  | { kind: 'context_op'; op: 'pin' | 'unpin' | 'clear' | 'scope' | 'status'; target?: string }
  | { kind: 'model_switch'; routingMode?: string; posture?: string; taskClass?: string }
  | {
      kind: 'server_copilot'
      action:
        | 'open_server_manager'
        | 'plan_blueprint'
        | 'plan_exposure'
        | 'open_join_code'
        | 'open_oobe'
        | 'patch_status'
        | 'patch_verify'
        | 'patch_rollback_preview'
      tab?: 'roles' | 'solutions' | 'blueprints' | 'domain' | 'ingress' | 'patches'
      blueprintId?: string
      itemId?: string
      exposureMode?: 'private' | 'public-acme' | 'public-tunnel'
      dryRunOnly: true
      label: string
    }
  | {
      kind: 'hydra_copilot'
      action:
        | 'open_a2a_studio'
        | 'open_mcp_studio'
        | 'open_hydra_brief'
        | 'summon_agent'
        | 'project_mcp_ui'
        | 'run_playbook_preview'
      tab: 'a2a' | 'mcp' | 'hydra'
      agentId?: string
      pack?: string
      tool?: string
      playbookId?: string
      dryRunOnly: true
      label: string
    }
  | { kind: 'generate_ui'; prompt: string; verbHint?: string }

const VERB_KEYWORDS: Record<string, string> = {
  shop: 'shop',
  buy: 'shop',
  compare: 'shop',
  price: 'shop',
  create: 'create',
  design: 'create',
  draw: 'create',
  write: 'create',
  build: 'create',
  research: 'research',
  study: 'research',
  investigate: 'research',
  news: 'news',
  headlines: 'news',
  briefing: 'news',
  watch: 'watch',
  video: 'watch',
  stream: 'watch',
  movie: 'watch',
  listen: 'listen',
  music: 'listen',
  podcast: 'listen',
  audio: 'listen',
  read: 'read',
  article: 'read',
  book: 'read',
  fix: 'fix',
  debug: 'fix',
  troubleshoot: 'fix',
  repair: 'fix',
  locate: 'locate',
  map: 'locate',
  travel: 'locate',
  flight: 'locate',
  social: 'social',
  post: 'social',
  tweet: 'social',
  reply: 'social',
  finance: 'finance',
  budget: 'finance',
  money: 'finance',
  expense: 'finance',
  invest: 'finance',
}

export function inferVerbFromPrompt(text: string): string | undefined {
  const words = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  for (const w of words) {
    if (VERB_KEYWORDS[w]) return VERB_KEYWORDS[w]
  }
  return undefined
}

/** Parses spoken or typed input in <15ms into an OS shell command or Dynamic AI UI generation. */
export function parseShellCommand(raw: string): ShellIntent {
  const text = raw.trim()
  const lower = text.toLowerCase().replace(/[.!?]+$/g, '').trim()

  // Explicit MCP-to-UI / web embed command: "embed https://..." or "mcp https://..."
  const mcpMatch = text.match(/^(?:open\s+)?(?:mcp(?:\s+ui)?|embed|ui)\s+(https?:\/\/\S+)/i)
  if (mcpMatch) {
    const url = mcpMatch[1]
    let host = 'MCP App'
    try {
      host = new URL(url).hostname.replace(/^www\./, '')
    } catch { /* ignore */ }
    return { kind: 'open_mcp_ui', url, title: `MCP · ${host}` }
  }

  // Quick F-key / slot voice trigger: "press f1", "action 3", "run f2"
  const slotMatch = lower.match(/^(?:press|run|hit|click|slot|action)?\s*f([1-9]|10)$/)
  if (slotMatch) {
    return { kind: 'trigger_slot', index: Number(slotMatch[1]) - 1 }
  }

  // Workspace switching: "workspace 1..4"
  const wsMatch = lower.match(/^(?:go\s+to\s+|switch\s+to\s+)?(?:workspace|desk|desktop)\s+([1-4])$/)
  if (wsMatch) {
    return { kind: 'workspace', index: Number(wsMatch[1]) as 1 | 2 | 3 | 4 }
  }

  // Shell density & Hydra Desk pure-business modes (`workos` accepted as alias -> `hydra`)
  if (
    /^(?:hydra\s+desk(?:\s+mode)?|hydra\s+mode|hydra\s+work\s+mode|work\s+mode|workos\s+mode|business\s+mode|(?:enter|switch\s+to|enable)\s+(?:hydra\s+desk|hydra\s+mode|workos)(?:\s+mode)?)$/.test(
      lower,
    )
  ) {
    return { kind: 'shell_mode', mode: 'hydra' }
  }
  if (/^(?:zen\s+mode|enter\s+zen|minimal\s+mode)$/.test(lower)) {
    return { kind: 'shell_mode', mode: 'zen' }
  }
  if (/^(?:power\s+mode|power\s+user|full\s+mode)$/.test(lower)) {
    return { kind: 'shell_mode', mode: 'power' }
  }
  if (/^(?:normal\s+mode|workspace\s+mode|standard\s+mode|spatial\s+mode|exit\s+hydra\s+desk|exit\s+workos)$/.test(lower)) {
    return { kind: 'shell_mode', mode: 'workspace' }
  }

  // Window management commands
  if (/^(?:show\s+desktop|hide\s+windows|clear\s+screen|sweep\s+windows)$/.test(lower)) {
    return { kind: 'window_action', action: 'show_desktop' }
  }
  if (/^(?:close\s+(?:this\s+)?window|close\s+app)$/.test(lower)) {
    return { kind: 'window_action', action: 'close' }
  }
  if (/^(?:maximize|full\s*screen|expand\s+window)$/.test(lower)) {
    return { kind: 'window_action', action: 'maximize' }
  }
  if (/^(?:minimize|hide\s+window)$/.test(lower)) {
    return { kind: 'window_action', action: 'minimize' }
  }

  // Simple OS Basic Apps
  if (/^(?:open|launch|start)\s+(?:the\s+)?(?:web\s+)?browser$/.test(lower) || lower === 'browser') {
    return { kind: 'open_app', appId: 'browser', label: 'Browser' }
  }
  if (/^(?:open|launch|start)\s+(?:the\s+)?(?:terminal|shell|console)$/.test(lower) || lower === 'terminal') {
    return { kind: 'open_app', appId: 'terminal', label: 'Terminal' }
  }
  if (/^(?:open|launch|start)\s+(?:the\s+)?(?:files|file\s+manager|documents|folders)$/.test(lower) || lower === 'files') {
    return { kind: 'open_app', appId: 'files', label: 'Files' }
  }
  if (/^(?:open|launch|start)\s+(?:the\s+)?(?:settings|preferences|system\s+settings)$/.test(lower) || lower === 'settings') {
    return { kind: 'open_app', appId: 'settings', label: 'Settings' }
  }
  if (/^(?:open|launch|start)\s+artcraft$/.test(lower) || lower === 'artcraft') {
    return { kind: 'open_url', url: 'https://getartcraft.com/', label: 'ArtCraft' }
  }

  // Spatial primitives & overlays
  if (/^(?:open|show|enlarge|zoom)?\s*(?:planet\s+)?(?:earth|globe|world\s+map|shadowbroker)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'earth', force: true }
  }
  if (/^(?:open|show|toggle)?\s*(?:agents|agents\s+working|beadspace|who\s+is\s+working)$/.test(lower)) {
    return { kind: 'workspace', index: 2 }
  }
  if (/^(?:open|show|toggle)?\s*(?:rolodex|app\s+deck|my\s+apps)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'rolodex', force: true }
  }
  if (/^(?:open|show|toggle)?\s*(?:radial|quick\s+menu|launcher|start\s+menu)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'radial', force: true }
  }
  if (/^(?:open|show|toggle)?\s*(?:copilot|side\s*panel|assistant\s+drawer)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'copilot', force: true }
  }
  if (/^(?:open|show|start)?\s*(?:orientation|onboarding|tour|guide|help)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'onboarding', tab: 'tour', force: true }
  }
  if (/^(?:download|install|get\s+uprize|run\s+locally|setup)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'onboarding', tab: 'download', force: true }
  }
  if (/^(?:connect\s+)?(?:occupysaas|occupy\s*saas|join\s+occupysaas|dev\s+workspace)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'onboarding', tab: 'occupysaas', force: true }
  }
  if (/^(?:open|show)?\s*(?:urbot|discord\s+bot)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'onboarding', tab: 'urbot', force: true }
  }
  if (/^(?:open|show|start)?\s*(?:enterprise\s+)?demo$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'onboarding', tab: 'demo', force: true }
  }
  if (/^(?:open|show|toggle)?\s*(?:extensions|extension\s+store|aithershop|shop|packs|skills)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'extensions', force: true }
  }
  if (/^(?:open|show|toggle)?\s*(?:backends|ai\s+backends|model\s+router|models)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'backends', force: true }
  }
  if (/^(?:open|show|toggle)?\s*(?:brain|aither\s+brain|memory|deep\s+research)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'brain', force: true }
  }
  if (/^(?:open|show)?\s*(?:xr|xr\s+mode|xr\s+deck|spatial\s+glass|glasses|hand\s+cam)$|^toggle\s+(?:xr\s+deck|spatial\s+glass|glasses|hand\s+cam)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'xr', force: true }
  }
  if (/^(?:open|launch|show)?\s*(?:workos|enterprise(?:\s+identity|\s+trust)?|admin\s+portal|audit\s+log|fga|rbac|awiam|awdit)$/.test(lower)) {
    return { kind: 'open_app', appId: 'workos', label: 'Enterprise Identity & Trust' }
  }
  if (/^(?:open|launch|show)?\s*(?:zeroauthy|zero\s*authy|identity|oidc|sso|auth\s+provider)$/.test(lower)) {
    return { kind: 'open_app', appId: 'zeroauthy', label: 'ZeroAuthy' }
  }
  if (/^(?:open|launch|show)?\s*(?:salescompel|sales\s*compel|crm|deals|pipeline)$/.test(lower)) {
    return { kind: 'open_app', appId: 'salescompel', label: 'SalesCompel' }
  }
  if (/^(?:open|launch|show)?\s*(?:proton(?:\s+suite|\s+mail|\s+pass|\s+drive|\s+vpn)?)$/.test(lower)) {
    return { kind: 'open_app', appId: 'proton', label: 'Proton Sovereign Suite' }
  }

  // ── Voice Server Copilot Intents (ALWAYS dry-run preview before any mutation!) ──
  if (/^(?:open|launch|run|start|show)\s+(?:the\s+)?(?:server\s+setup|server\s+oobe|first[- ]boot\s+server(?:\s+setup|\s+oobe)?)$|^server\s+(?:setup|oobe)$/.test(lower)) {
    return {
      kind: 'server_copilot',
      action: 'open_oobe',
      dryRunOnly: true,
      label: 'Server Setup OOBE',
    }
  }
  if (/^(?:open|launch|show)?\s*(?:server\s+manager|server\s+roles|add\s+roles(?:\s+and\s+features)?|manage\s+server\s+roles)$/.test(lower)) {
    return {
      kind: 'server_copilot',
      action: 'open_server_manager',
      tab: 'roles',
      dryRunOnly: true,
      label: 'Server Manager',
    }
  }
  if (/^(?:generate|create|mint|issue|new)?\s*(?:a\s+)?(?:workstation\s+)?join\s+code$|^join\s+(?:a\s+)?workstation$|^(?:open|show)\s+(?:domain\s+(?:and|&)\s+workstations|workstation\s+fleet|group\s+policy|gpo)$/.test(lower)) {
    return {
      kind: 'server_copilot',
      action: 'open_join_code',
      tab: 'domain',
      dryRunOnly: true,
      label: 'Workstation Join Code',
    }
  }
  if (
    /^(?:check\s+(?:patch\s+status|awpatch(?:\s+status)?|security\s+patches)|(?:open|launch|show)\s+(?:the\s+)?(?:patch\s+manager|awpatch(?:\s+status)?|security\s+patches|patches)|(?:patch\s+status|awpatch\s+status|patch\s+manager|awpatch))$/.test(
      lower,
    )
  ) {
    return {
      kind: 'server_copilot',
      action: 'patch_status',
      tab: 'patches',
      dryRunOnly: true,
      label: 'Patch Manager (awpatch)',
    }
  }
  if (
    /^(?:verify|validate|check\s+signatures?\s+(?:on|for))\s+(?:the\s+)?(?:security\s+patches|awpatch(?:\s+bundle)?|active\s+patch(?:\s+bundle)?|patch\s+bundle|patches)$/.test(
      lower,
    )
  ) {
    return {
      kind: 'server_copilot',
      action: 'patch_verify',
      tab: 'patches',
      dryRunOnly: true,
      label: 'Verify Security Patches (awpatch)',
    }
  }
  if (
    /^(?:preview\s+)?(?:roll\s*back)\s+(?:the\s+)?(?:last\s+patch|latest\s+patch|awpatch|security\s+patch|patch)(?:\s+preview|\s+dry[- ]run)?$|^preview\s+patch\s+roll\s*back$/.test(
      lower,
    )
  ) {
    return {
      kind: 'server_copilot',
      action: 'patch_rollback_preview',
      tab: 'patches',
      dryRunOnly: true,
      label: 'Dry-Run Patch Rollback (awpatch)',
    }
  }
  const blueprintDeployMatch = lower.match(
    /^(?:deploy|plan|preview|install|setup)\s+(?:the\s+)?(small\s+business\s+in\s+a\s+box|smb\s+in\s+a\s+box|engineering(?:\s+(?:&|and))?\s+agency|creative\s+studio|it(?:\s+(?:&|and))?\s+compliance(?:\s+core)?)(?:\s+blueprint)?$/,
  )
  if (blueprintDeployMatch) {
    const rawBp = blueprintDeployMatch[1].replace(/\s+/g, ' ').trim()
    const blueprintMap: Array<{ re: RegExp; id: string; name: string }> = [
      { re: /^(?:small business|smb) in a box$/, id: 'smb-in-a-box', name: 'Small Business in a Box' },
      { re: /^engineering(?: (?:&|and))? agency$/, id: 'engineering-agency', name: 'Engineering & Agency' },
      { re: /^creative studio$/, id: 'creative-studio', name: 'Creative Studio' },
      { re: /^it(?: (?:&|and))? compliance(?: core)?$/, id: 'it-compliance-core', name: 'IT & Compliance Core' },
    ]
    const hit = blueprintMap.find((b) => b.re.test(rawBp))
    if (hit) {
      return {
        kind: 'server_copilot',
        action: 'plan_blueprint',
        tab: 'blueprints',
        blueprintId: hit.id,
        dryRunOnly: true,
        label: `Dry-Run Plan: ${hit.name}`,
      }
    }
  }
  const exposePublicMatch = lower.match(
    /^(?:expose|publish|make)\s+([a-z0-9][a-z0-9\s._-]{1,36}?)\s+(?:publicly|public|via\s+(?:acme|tunnel)|with\s+(?:acme|tunnel)|over\s+(?:acme|tunnel))$/,
  )
  const makePrivateMatch = lower.match(
    /^(?:make|set|keep|switch)\s+([a-z0-9][a-z0-9\s._-]{1,36}?)\s+private$/,
  )
  if (exposePublicMatch || makePrivateMatch) {
    const rawApp = (exposePublicMatch?.[1] || makePrivateMatch?.[1] || '').trim()
    const resolveExposureItemId = (token: string): string => {
      const t = token.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
      if (/^(?:crm|salescompel|salesforce)$/.test(t)) return 'crm-salescompel'
      if (/^(?:issues|gidora|jira)$/.test(t)) return 'issues-gidora'
      if (/^(?:sign|signxline|docusign|esign)$/.test(t)) return 'esign-signxline'
      if (/^(?:wiki|sophidora|confluence)$/.test(t)) return 'wiki-sophidora'
      if (/^(?:desk|servidora|servicenow|itsm)$/.test(t)) return 'itsm-servidora'
      if (/^(?:community|discourse|forum)$/.test(t)) return 'community-discourse'
      if (/^(?:office|aitherone|aitherone office)$/.test(t)) return 'office-aitherone'
      if (/^(?:forms|formbridge)$/.test(t)) return 'forms-formbridge'
      if (/^(?:brain|aithernexus|aithernexus brain|company brain)$/.test(t)) return 'company-brain'
      if (/^(?:ops|smb field kit|field kit)$/.test(t)) return 'smb-field-kit'
      if (/^(?:tax|taxdesk)$/.test(t)) return 'taxdesk'
      if (/^(?:auth|zeroauthy|zeroauthy dc)$/.test(t)) return 'zeroauthy-dc'
      if (/^(?:patches|awpatch|patch server|wsus)$/.test(t)) return 'patch-awpatch'
      return t.replace(/\s+/g, '-')
    }
    const itemId = resolveExposureItemId(rawApp)
    const exposureMode: 'private' | 'public-acme' | 'public-tunnel' = makePrivateMatch
      ? 'private'
      : /\btunnel\b/.test(lower)
        ? 'public-tunnel'
        : 'public-acme'
    return {
      kind: 'server_copilot',
      action: 'plan_exposure',
      tab: 'ingress',
      itemId,
      exposureMode,
      dryRunOnly: true,
      label: `Dry-Run Exposure: ${itemId} → ${exposureMode}`,
    }
  }

  // ── Voice A2A · MCP-to-UI · Hydra Ops Autopilot Intents (ALWAYS dryRunOnly: true!) ──
  if (/^(?:open|launch|show)\s+(?:the\s+)?(?:a2a(?:\s+studio|\s+agents)?|agent\s+studio|a2a\s+mcp(?:\s+studio)?)$|^a2a\s+studio$/.test(lower)) {
    return {
      kind: 'hydra_copilot',
      action: 'open_a2a_studio',
      tab: 'a2a',
      dryRunOnly: true,
      label: 'A2A & Dynamic UI Studio',
    }
  }
  if (/^(?:open|launch|show)\s+(?:the\s+)?(?:mcp(?:\s+to\s+ui|\s*-to-\s*ui)?\s+studio|mcp\s+studio|mcp\s+catalog)$|^mcp\s+studio$/.test(lower)) {
    return {
      kind: 'hydra_copilot',
      action: 'open_mcp_studio',
      tab: 'mcp',
      dryRunOnly: true,
      label: 'MCP-to-UI Studio',
    }
  }
  if (/^(?:open|launch|show)\s+(?:the\s+)?(?:hydra(?:\s+ops)?(?:\s+morning)?\s+brief|morning\s+brief|hydra\s+ops(?:\s+autopilot)?)$|^(?:hydra\s+)?morning\s+brief$/.test(lower)) {
    return {
      kind: 'hydra_copilot',
      action: 'open_hydra_brief',
      tab: 'hydra',
      dryRunOnly: true,
      label: 'Hydra Ops Morning Brief',
    }
  }
  const summonAgentMatch = lower.match(
    /^summon\s+@?([a-z0-9][a-z0-9\s_-]{1,28}?)(?:\s+agent(?:\s+ui)?|\s+ui)?$/,
  )
  if (summonAgentMatch) {
    const rawAgent = summonAgentMatch[1].trim().replace(/\s+/g, '-')
    const resolveA2aAgentId = (token: string): string => {
      if (['atlas', 'demi', 'lyra', 'iris', 'hydra'].includes(token)) return token
      if (token.endsWith('-agent')) return token
      if (/^(?:hydra-ops|hydraops|autopilot|morning-brief|ops)$/.test(token)) return 'hydra-ops-agent'
      if (/^(?:zeroauthy|auth|sso|identity)$/.test(token)) return 'zeroauthy-agent'
      if (/^(?:salescompel|crm|sales)$/.test(token)) return 'salescompel-agent'
      if (/^(?:gidora|jira|issues)$/.test(token)) return 'gidora-agent'
      if (/^(?:signxline|docusign|esign|sign)$/.test(token)) return 'signxline-agent'
      if (/^(?:sophidora|confluence|wiki|kb)$/.test(token)) return 'sophidora-agent'
      if (/^(?:servidora|servicenow|itsm|desk)$/.test(token)) return 'servidora-agent'
      if (/^(?:serenehr|serene-hr|bamboohr|hr|people)$/.test(token)) return 'serenehr-agent'
      if (/^(?:whisperwell|zulip|chat|comms)$/.test(token)) return 'whisperwell-agent'
      if (/^(?:greetwell|intercom|support|inbox)$/.test(token)) return 'greetwell-agent'
      if (/^(?:datawell|datadog|observability|telemetry|chronicle)$/.test(token)) return 'datawell-agent'
      return `${token}-agent`
    }
    const agentId = resolveA2aAgentId(rawAgent)
    return {
      kind: 'hydra_copilot',
      action: 'summon_agent',
      tab: 'a2a',
      agentId,
      dryRunOnly: true,
      label: `Summon @${agentId} UI`,
    }
  }
  const projectMcpMatch = lower.match(
    /^(?:project|build|render)\s+(?:mcp(?:\s*-?to-?\s*ui|\s+ui)?\s+(?:for\s+)?|tool\s+ui\s+(?:for\s+)?)([a-z0-9_-]{2,24})[\s./:]+([a-z0-9._-]{2,40})$/,
  )
  if (projectMcpMatch) {
    const pack = projectMcpMatch[1].trim()
    const tool = projectMcpMatch[2].trim()
    return {
      kind: 'hydra_copilot',
      action: 'project_mcp_ui',
      tab: 'mcp',
      pack,
      tool,
      dryRunOnly: true,
      label: `Project MCP UI: ${pack}.${tool}`,
    }
  }
  const playbookMatch = lower.match(
    /^(?:run|preview|execute|start|trigger)\s+(?:the\s+)?(?:hydra\s+)?(hire\s+to\s+onboard|hire_to_onboard|terminate\s+kill[- ]?switch|terminate_kill_switch|deal\s+to\s+delivery|deal_to_delivery|incident\s+to\s+kb|incident_to_kb|cve\s+to\s+patch|cve_to_patch|ticket\s+to\s+resolution|ticket_to_resolution)(?:\s+playbook)?$/,
  )
  if (playbookMatch) {
    const rawPb = playbookMatch[1].replace(/[\s-]+/g, '_')
    const pbLabelMap: Record<string, string> = {
      hire_to_onboard: 'Hire → Onboard',
      terminate_kill_switch: 'Terminate Kill-Switch (Hard T2)',
      deal_to_delivery: 'Deal → Sign → Delivery',
      incident_to_kb: 'Incident → KB',
      cve_to_patch: 'CVE → awpatch (Hard T2)',
      ticket_to_resolution: 'Ticket → $0.00 AI / Gidora → DataWell',
    }
    return {
      kind: 'hydra_copilot',
      action: 'run_playbook_preview',
      tab: 'hydra',
      playbookId: rawPb,
      dryRunOnly: true,
      label: `Dry-Run Playbook: ${pbLabelMap[rawPb] || rawPb}`,
    }
  }

  if (/^(?:open|launch|show|deploy)?\s*(?:occupy\s*saas|occupy\s*hydra|business\s+suite|suite|gidora|jira|signxline|sign\s*x\s*line|docusign|esign|sophidora|confluence|wiki|servidora|servicenow|itsm|serene\s*hr|bamboohr|whisperwell|zulip|greetwell|intercom|datawell|datadog)$/.test(lower)) {
    return { kind: 'open_app', appId: 'occupysaas', label: 'OccupySaaS Business Suite' }
  }

  // ── Voice-First OS Tier Switching ──
  const tierMatch = lower.match(
    /^(?:switch\s+(?:to\s+)?|activate\s+|enter\s+|set\s+tier\s+(?:to\s+)?)?(home\s*os|hearth|aither\s*os|uprize\s*os|fairies)(?:\s+tier|\s+os|\s+mode)?$/,
  )
  if (tierMatch) {
    const rawTier = tierMatch[1].replace(/\s+/g, '')
    const tier: OsTierId =
      rawTier === 'homeos' || rawTier === 'hearth'
        ? 'hearth'
        : rawTier === 'aitheros'
          ? 'aitheros'
          : rawTier === 'fairies'
            ? 'fairies'
            : 'uprizeos'
    return { kind: 'os_tier', tier }
  }

  // ── Action Bar Lane & Sub-Deck Commands ──
  const laneMatch = lower.match(
    /^(?:switch\s+|open\s+|show\s+|action\s*bar\s+)?(?:lane\s+(?:to\s+)?)?(ring|window|agents|enterprise|xr|context|rolodex|copilot)(?:\s+lane|\s+bar)?$/,
  )
  if (laneMatch && (/\blane\b|\baction\s*bar\b/.test(lower) || ['enterprise', 'xr'].includes(laneMatch[1]))) {
    return { kind: 'action_bar', op: 'select_lane', lane: laneMatch[1] as ActionBarLane }
  }
  if (/^(?:next\s+(?:action\s*bar\s+)?lane|flip\s+lane\s+right)$/.test(lower)) {
    return { kind: 'action_bar', op: 'next_lane' }
  }
  if (/^(?:prev(?:ious)?\s+(?:action\s*bar\s+)?lane|flip\s+lane\s+left)$/.test(lower)) {
    return { kind: 'action_bar', op: 'prev_lane' }
  }
  if (/^(?:next\s+(?:sub)?deck|flip\s+deck\s+down)$/.test(lower)) {
    return { kind: 'action_bar', op: 'next_deck' }
  }
  if (/^(?:prev(?:ious)?\s+(?:sub)?deck|flip\s+deck\s+up)$/.test(lower)) {
    return { kind: 'action_bar', op: 'prev_deck' }
  }

  // ── Context Envelope Commands ──
  if (/^(?:pin|freeze|lock)\s+(?:this\s+)?(?:window\s+)?context$/.test(lower)) {
    return { kind: 'context_op', op: 'pin' }
  }
  if (/^(?:unpin|unfreeze|unlock)\s+(?:window\s+)?context$/.test(lower)) {
    return { kind: 'context_op', op: 'unpin' }
  }
  if (/^(?:clear|reset|wipe)\s+(?:the\s+)?context$/.test(lower)) {
    return { kind: 'context_op', op: 'clear' }
  }
  if (/^(?:context\s+status|what\s+is\s+(?:my|the)\s+context|show\s+context)$/.test(lower)) {
    return { kind: 'context_op', op: 'status' }
  }
  const scopeCtxMatch = text.match(/^(?:scope\s+context(?:\s+to)?|context\s+note)\s+(.+)$/i)
  if (scopeCtxMatch && scopeCtxMatch[1].trim()) {
    return { kind: 'context_op', op: 'scope', target: scopeCtxMatch[1].trim() }
  }

  // ── Optimized Model Selection / Routing Mode Switching ──
  if (/^(?:switch\s+to\s+|set\s+|use\s+)?local\s*only(?:\s+routing|\s+mode)?$/.test(lower)) {
    return { kind: 'model_switch', routingMode: 'local_only' }
  }
  if (/^(?:switch\s+to\s+|set\s+|use\s+)?local\s*first(?:\s+routing|\s+mode)?$/.test(lower)) {
    return { kind: 'model_switch', routingMode: 'local_first' }
  }
  if (/^(?:switch\s+to\s+|set\s+|use\s+)?(?:hybrid|fusion)(?:\s+fusion|\s+routing|\s+mode)?$/.test(lower)) {
    return { kind: 'model_switch', routingMode: 'hybrid_fusion' }
  }
  if (/^(?:switch\s+to\s+|set\s+|use\s+)?cloud\s*(?:primary|byok)?(?:\s+routing|\s+mode)?$/.test(lower)) {
    return { kind: 'model_switch', routingMode: 'cloud_primary' }
  }
  if (/^(?:use\s+|switch\s+to\s+)?(?:fast|quick)\s+(?:model|route)$/.test(lower)) {
    return { kind: 'model_switch', taskClass: 'quick_control' }
  }
  if (/^(?:use\s+|switch\s+to\s+)?deep\s+reasoning(?:\s+model|\s+mode)?$/.test(lower)) {
    return { kind: 'model_switch', taskClass: 'deep_reasoning' }
  }
  if (/^(?:auto\s*tune\s+(?:model|posture)|auto\s+posture)$/.test(lower)) {
    return { kind: 'model_switch', posture: 'auto' }
  }

  // Focus/filter agent in BeadSpace (after app, overlay, context, lane, tier & model rules)
  const focusAgentMatch = lower.match(/^(?:focus|show|filter)\s+(?:agent\s+)?@?([a-z0-9_-]{2,20})$/)
  if (
    focusAgentMatch &&
    ![
      'desktop',
      'window',
      'earth',
      'globe',
      'menu',
      'apps',
      'context',
      'proton',
      'workos',
      'occupysaas',
      'gidora',
      'signxline',
      'sophidora',
      'servidora',
      'zeroauthy',
      'salescompel',
      'copilot',
      'rolodex',
      'radial',
      'help',
      'awpatch',
      'patches',
      'serenehr',
      'whisperwell',
      'greetwell',
      'datawell',
      'a2a',
      'mcp',
    ].includes(focusAgentMatch[1])
  ) {
    return { kind: 'focus_agent', agent: focusAgentMatch[1] === 'all' ? null : focusAgentMatch[1] }
  }

  // ── Deterministic OS Configuration & Control Intents ──
  const volSetMatch = lower.match(/^(?:set\s+)?(?:audio\s+)?volume\s+(?:to\s+)?(\d{1,3})%?$/)
  if (volSetMatch) {
    return {
      kind: 'os_control',
      controlId: 'audio.volume.set',
      params: { level: Math.min(100, Math.max(0, Number(volSetMatch[1]))) },
      label: `Volume ${volSetMatch[1]}%`,
    }
  }
  if (/^(?:volume\s+up|turn\s+up(?:\s+the)?\s+volume|louder)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'audio.volume.step', params: { delta: 10 }, label: 'Volume Up' }
  }
  if (/^(?:volume\s+down|turn\s+down(?:\s+the)?\s+volume|quieter)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'audio.volume.step', params: { delta: -10 }, label: 'Volume Down' }
  }
  if (/^(?:mute(?:\s+audio|\s+sound)?|silence)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'audio.volume.mute', params: { muted: true }, label: 'Mute Audio' }
  }
  if (/^(?:unmute(?:\s+audio|\s+sound)?)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'audio.volume.mute', params: { muted: false }, label: 'Unmute Audio' }
  }
  if (/^(?:mute\s+mic(?:rophone)?)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'audio.mic.mute', params: { muted: true }, label: 'Mute Mic' }
  }
  if (/^(?:unmute\s+mic(?:rophone)?)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'audio.mic.mute', params: { muted: false }, label: 'Unmute Mic' }
  }
  const brightSetMatch = lower.match(/^(?:set\s+)?(?:display\s+)?brightness\s+(?:to\s+)?(\d{1,3})%?$/)
  if (brightSetMatch) {
    return {
      kind: 'os_control',
      controlId: 'display.brightness.set',
      params: { level: Math.min(100, Math.max(0, Number(brightSetMatch[1]))) },
      label: `Brightness ${brightSetMatch[1]}%`,
    }
  }
  if (/^(?:brightness\s+up|brighter|increase\s+brightness)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'display.brightness.step', params: { delta: 10 }, label: 'Brightness Up' }
  }
  if (/^(?:brightness\s+down|dim(?:\s+screen)?|decrease\s+brightness)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'display.brightness.step', params: { delta: -10 }, label: 'Brightness Down' }
  }
  const nightMatch = lower.match(/^(?:(?:turn|set)\s+)?night\s*light\s+(on|off)$|^toggle\s+night\s*light$/)
  if (nightMatch) {
    return {
      kind: 'os_control',
      controlId: 'display.nightlight.set',
      params: nightMatch[1] ? { enabled: nightMatch[1] === 'on' } : {},
      label: 'Night Light',
    }
  }
  const xrMatch = lower.match(/^(?:toggle\s+xr(?:\s+mode)?|xr\s+(?:glass\s+)?mode\s+(on|off)|enable\s+xr|disable\s+xr)$/)
  if (xrMatch) {
    const enabled = xrMatch[1] ? xrMatch[1] === 'on' : /^enable/.test(lower) ? true : /^disable/.test(lower) ? false : undefined
    return {
      kind: 'os_control',
      controlId: 'display.xr.toggle',
      params: enabled !== undefined ? { enabled } : {},
      label: 'XR Display',
    }
  }
  if (/^(?:enable|turn\s+on)\s+reduce\s*motion$/.test(lower)) {
    return { kind: 'os_control', controlId: 'ui.reduce_motion.set', params: { enabled: true }, label: 'Reduce Motion ON' }
  }
  if (/^(?:disable|turn\s+off)\s+reduce\s*motion$/.test(lower)) {
    return { kind: 'os_control', controlId: 'ui.reduce_motion.set', params: { enabled: false }, label: 'Reduce Motion OFF' }
  }
  const calmMatch = lower.match(/^(?:(?:turn|set)\s+)?calm\s+mode\s+(on|off)$|^(enable|disable)\s+calm(?:\s+mode)?$/)
  if (calmMatch) {
    const enabled = calmMatch[1] ? calmMatch[1] === 'on' : calmMatch[2] === 'enable'
    return { kind: 'os_control', controlId: 'power.calm.set', params: { enabled }, label: `Calm Mode ${enabled ? 'ON' : 'OFF'}` }
  }
  const dndMatch = lower.match(/^(?:(?:turn|set)\s+)?(?:do\s+not\s+disturb|dnd)\s+(on|off)$|^(enable|disable)\s+(?:do\s+not\s+disturb|dnd)$/)
  if (dndMatch) {
    const enabled = dndMatch[1] ? dndMatch[1] === 'on' : dndMatch[2] === 'enable'
    return { kind: 'os_control', controlId: 'power.dnd.set', params: { enabled }, label: `DND ${enabled ? 'ON' : 'OFF'}` }
  }
  if (/^(?:wifi|wi-fi)\s+status$|^check\s+(?:wifi|wi-fi)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'net.wifi.status', params: {}, label: 'Wi-Fi Status' }
  }
  if (/^(?:bluetooth\s+status|check\s+bluetooth)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'net.bluetooth.status', params: {}, label: 'Bluetooth Status' }
  }
  if (/^(?:mesh\s+status|network\s+status|check\s+mesh)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'net.mesh.status', params: {}, label: 'Mesh Status' }
  }
  if (/^(?:lock\s+(?:workstation|screen|desktop))$/.test(lower)) {
    return { kind: 'os_control', controlId: 'power.lock', params: {}, label: 'Lock Workstation' }
  }
  if (/^(?:disable\s+firewall|turn\s+off\s+firewall)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'firewall_disable', params: {}, label: 'Firewall Disable' }
  }
  if (/^(?:undo\s+(?:last\s+)?(?:os\s+)?control|undo\s+setting)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'os.undo', params: {}, label: 'Undo OS Control' }
  }
  if (/^(?:os\s+status|system\s+status|control\s+status)$/.test(lower)) {
    return { kind: 'os_control', controlId: 'os.status', params: {}, label: 'OS Status' }
  }

  // Particle Swarm controls
  if (/^(?:1\s*million|1m|max)\s*(?:particles|swarm)?$/.test(lower)) {
    return { kind: 'swarm', action: 'density_1m' }
  }
  if (/^(?:500k|524k|medium)\s*(?:particles|swarm)?$/.test(lower)) {
    return { kind: 'swarm', action: 'density_524k' }
  }
  if (/^(?:250k|262k|low)\s*(?:particles|swarm)?$/.test(lower)) {
    return { kind: 'swarm', action: 'density_262k' }
  }
  if (/^(?:morph|next\s+scene|change\s+shape)$/.test(lower)) {
    return { kind: 'swarm', action: 'morph' }
  }
  if (/^(?:sculpt|sculpt\s+mode|particles\s+only)$/.test(lower)) {
    return { kind: 'swarm', action: 'sculpt' }
  }

  // Quick Task capture: "pin task ..." or "remind me to ..."
  const taskMatch = text.match(/^(?:pin\s+task|add\s+task|new\s+task|remind\s+me(?:\s+to)?)\s+(.+)$/i)
  if (taskMatch && taskMatch[1].trim()) {
    return { kind: 'pin_task', title: taskMatch[1].trim() }
  }

  // Single bare activity verb switches the radial ring
  const bareVerbs = ['shop', 'create', 'research', 'news', 'watch', 'listen', 'read', 'fix', 'locate', 'social', 'finance']
  if (bareVerbs.includes(lower)) {
    return { kind: 'select_verb', verbId: lower }
  }

  // Everything else → Dynamically AI-Generated UI Window!
  return {
    kind: 'generate_ui',
    prompt: text,
    verbHint: inferVerbFromPrompt(text),
  }
}

// ── Browser Web Speech API wrapper (graceful when unsupported / denied) ──────

interface SpeechRecognitionAlternativeLike {
  transcript: string
  confidence: number
}
interface SpeechRecognitionResultLike {
  isFinal: boolean
  length: number
  [idx: number]: SpeechRecognitionAlternativeLike
}
interface SpeechRecognitionEventLike {
  resultIndex: number
  results: {
    length: number
    [idx: number]: SpeechRecognitionResultLike
  }
}
interface SpeechRecognitionLike {
  continuous: boolean
  interimResults: boolean
  lang: string
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((ev: { error: string }) => void) | null
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechCtor = new () => SpeechRecognitionLike

function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor
    webkitSpeechRecognition?: SpeechCtor
  }
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

export function isBrowserVoiceSupported(): boolean {
  return getSpeechCtor() !== null
}

export interface VoiceSessionCallbacks {
  onStart?: () => void
  onInterim?: (transcript: string) => void
  onFinal?: (transcript: string) => void
  onEnd?: () => void
  onError?: (code: string) => void
}

export class BrowserVoiceController {
  private rec: SpeechRecognitionLike | null = null
  private active = false

  start(cb: VoiceSessionCallbacks): boolean {
    const Ctor = getSpeechCtor()
    if (!Ctor) {
      cb.onError?.('unsupported')
      return false
    }
    this.stop()
    const rec = new Ctor()
    rec.continuous = false
    rec.interimResults = true
    rec.lang = 'en-US'
    rec.onstart = () => {
      this.active = true
      cb.onStart?.()
    }
    rec.onresult = (ev) => {
      let interim = ''
      let finalText = ''
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i]
        const t = res[0]?.transcript || ''
        if (res.isFinal) finalText += t
        else interim += t
      }
      if (interim.trim()) cb.onInterim?.(interim.trim())
      if (finalText.trim()) cb.onFinal?.(finalText.trim())
    }
    rec.onerror = (ev) => {
      this.active = false
      cb.onError?.(ev.error || 'error')
    }
    rec.onend = () => {
      this.active = false
      cb.onEnd?.()
    }
    this.rec = rec
    try {
      rec.start()
      return true
    } catch {
      this.active = false
      cb.onError?.('start_failed')
      return false
    }
  }

  stop(): void {
    if (this.rec) {
      try {
        this.rec.stop()
      } catch {
        /* ignore */
      }
      this.rec = null
    }
    this.active = false
  }

  isActive(): boolean {
    return this.active
  }
}

export function speakShortReply(text: string, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text.slice(0, 140))
    utter.rate = 1.08
    utter.pitch = 1.0
    utter.volume = 0.85
    window.speechSynthesis.speak(utter)
  } catch {
    /* ignore */
  }
}

export async function speakReplyWithFallback(
  text: string,
  enabled: boolean,
  opts?: { voiceApiBase?: string; voice?: string; household?: boolean; fetchImpl?: typeof fetch },
): Promise<{ spoken: boolean; engine: 'web-speech' | 'aither-voice' | 'silent' }> {
  const clean = String(text || '').trim().slice(0, 240)
  if (!enabled || !clean) return { spoken: false, engine: 'silent' }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(clean.slice(0, 160))
      utter.rate = 1.06
      utter.pitch = 1.0
      utter.volume = 0.85
      window.speechSynthesis.speak(utter)
      return { spoken: true, engine: 'web-speech' }
    } catch {
      /* fall through to AitherVoice /api/voice/synthesize */
    }
  }

  const fx = opts?.fetchImpl || (typeof fetch === 'function' ? fetch : undefined)
  if (!fx) return { spoken: false, engine: 'silent' }
  const base = (opts?.voiceApiBase || '').replace(/\/$/, '')
  try {
    const res = await fx(`${base}/api/voice/synthesize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: clean,
        voice: opts?.voice || 'chatterbox:vera',
        household: opts?.household ?? false,
      }),
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return { spoken: false, engine: 'silent' }
    const doc = (await res.json().catch(() => null)) as {
      success?: boolean
      audio_base64?: string
      format?: string
    } | null
    if (!doc?.success || !doc.audio_base64) {
      return { spoken: false, engine: 'silent' }
    }
    if (typeof Audio !== 'undefined') {
      const fmt = doc.format || 'wav'
      const audio = new Audio(`data:audio/${fmt};base64,${doc.audio_base64}`)
      void audio.play().catch(() => {})
    }
    return { spoken: true, engine: 'aither-voice' }
  } catch {
    return { spoken: false, engine: 'silent' }
  }
}

export class AitherVoiceFallbackController {
  private recorder: MediaRecorder | null = null
  private stream: MediaStream | null = null
  private active = false
  private chunks: BlobPart[] = []

  isActive(): boolean {
    return this.active
  }

  async start(
    cb: VoiceSessionCallbacks,
    opts?: { voiceApiBase?: string; language?: string; maxDurationMs?: number; fetchImpl?: typeof fetch },
  ): Promise<boolean> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      cb.onError?.('aither_voice_mic_unavailable')
      return false
    }
    this.stop()
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const rec = new MediaRecorder(stream)
      this.stream = stream
      this.recorder = rec
      this.chunks = []
      this.active = true
      cb.onStart?.()

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.chunks.push(ev.data)
      }

      rec.onstop = async () => {
        this.active = false
        this.cleanupTracks()
        const blob = new Blob(this.chunks, { type: rec.mimeType || 'audio/webm' })
        this.chunks = []
        if (blob.size === 0) {
          cb.onEnd?.()
          return
        }
        try {
          const form = new FormData()
          form.append('audio', blob, 'utterance.webm')
          if (opts?.language) form.append('language', opts.language)
          const fx = opts?.fetchImpl || fetch
          const base = (opts?.voiceApiBase || '').replace(/\/$/, '')
          const res = await fx(`${base}/api/voice/hear`, {
            method: 'POST',
            body: form,
            signal: AbortSignal.timeout(8000),
          })
          if (!res.ok) {
            cb.onError?.(`hear_http_${res.status}`)
            cb.onEnd?.()
            return
          }
          const data = (await res.json().catch(() => ({}))) as { text?: string }
          const transcript = String(data.text || '').trim()
          if (transcript) cb.onFinal?.(transcript)
          else cb.onError?.('empty_transcript')
        } catch {
          cb.onError?.('aither_voice_unreachable')
        } finally {
          cb.onEnd?.()
        }
      }

      rec.start()
      const maxMs = opts?.maxDurationMs ?? 6000
      if (maxMs > 0 && typeof setTimeout === 'function') {
        setTimeout(() => {
          if (this.active && this.recorder?.state === 'recording') {
            this.stop()
          }
        }, maxMs)
      }
      return true
    } catch {
      this.active = false
      this.cleanupTracks()
      cb.onError?.('not-allowed')
      return false
    }
  }

  private cleanupTracks(): void {
    if (this.stream) {
      for (const t of this.stream.getTracks()) {
        try {
          t.stop()
        } catch {
          /* ignore */
        }
      }
      this.stream = null
    }
  }

  stop(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop()
      } catch {
        /* ignore */
      }
    } else {
      this.cleanupTracks()
    }
    this.active = false
  }
}
