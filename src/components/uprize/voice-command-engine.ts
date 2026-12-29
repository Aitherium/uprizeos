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
  | { kind: 'shell_mode'; mode: 'zen' | 'workspace' | 'power' }
  | { kind: 'pin_task'; title: string }
  | { kind: 'trigger_slot'; index: number }
  | { kind: 'select_verb'; verbId: string }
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

  // Shell density modes
  if (/^(?:zen\s+mode|enter\s+zen|minimal\s+mode)$/.test(lower)) {
    return { kind: 'shell_mode', mode: 'zen' }
  }
  if (/^(?:power\s+mode|power\s+user|full\s+mode)$/.test(lower)) {
    return { kind: 'shell_mode', mode: 'power' }
  }
  if (/^(?:normal\s+mode|workspace\s+mode|standard\s+mode)$/.test(lower)) {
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
  const focusAgentMatch = lower.match(/^(?:focus|show|filter)\s+(?:agent\s+)?@?([a-z0-9_-]{2,20})$/)
  if (focusAgentMatch && !['desktop', 'window', 'earth', 'globe', 'menu', 'apps'].includes(focusAgentMatch[1])) {
    return { kind: 'focus_agent', agent: focusAgentMatch[1] === 'all' ? null : focusAgentMatch[1] }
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
  if (/^(?:open|show|toggle)?\s*(?:xr|xr\s+mode|xr\s+deck|spatial\s+glass|glasses|hand\s+cam)$/.test(lower)) {
    return { kind: 'toggle_overlay', overlay: 'xr', force: true }
  }
  if (/^(?:open|launch|show)?\s*(?:proton|proton\s+suite|proton\s+mail|proton\s+pass|proton\s+drive)$/.test(lower)) {
    return { kind: 'open_app', appId: 'proton', label: 'Proton Suite' }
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
