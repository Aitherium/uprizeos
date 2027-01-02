/* ═══════════════════════════════════════════════════════════════════════════
   AITHER CONTEXT ENVELOPE (aither.context.v1) — Bounded, Scrubbed, Deterministic

   Clean-room browser- and Node-safe TypeScript implementation of the shared
   four-tier context envelope contract. Zero `node:*` imports so static export
   (`npm run export:static`) and browser runtime execute identically.
   ═══════════════════════════════════════════════════════════════════════════ */

export type OsTierId = 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'

export interface OsTierDescriptor {
  tier: 1 | 2 | 3 | 4
  id: OsTierId
  name: string
  role: string
  summary: string
  privacy_tier: ContextPrivacyTier
}

export const OS_TIER_DESCRIPTORS: Readonly<Record<OsTierId, OsTierDescriptor>> = {
  hearth: {
    tier: 1,
    id: 'hearth',
    name: 'HearthOS',
    role: 'Personal & Family Only',
    summary: 'Calm local-only personal & family spaces, GobboNet, zero business clutter',
    privacy_tier: 'strict_local_redacted',
  },
  aitheros: {
    tier: 2,
    id: 'aitheros',
    name: 'AitherOS',
    role: 'Personal + Work Hybrid (Living Particles & Spatial)',
    summary: 'Living 1M particles, Spatial XR, Planet Earth, awscope personal↔work bridge & optional UprizeOS Domain Join',
    privacy_tier: 'operator_scoped',
  },
  uprizeos: {
    tier: 3,
    id: 'uprizeos',
    name: 'UprizeOS',
    role: 'Pure Business & Work Server OS (Hydra Desk)',
    summary: 'Pure Business & Work OS (Server + 10-Headed Hydra Desk) · Server Manager, pure Apache-2.0 ZeroAuthy DC, Caddy split-horizon Ingress & 1-Code Workstation Join',
    privacy_tier: 'tenant_audit_scoped',
  },
  fairies: {
    tier: 4,
    id: 'fairies',
    name: 'FAIRIES',
    role: 'AI Supercomputer & GPU Cluster OS',
    summary: 'Bare-metal GPU racks, awboot PXE, awzeal-3fs KV fabric, MoLoRA & Swarm100K cluster control plane',
    privacy_tier: 'cluster_ops_no_pii',
  },
}

export function describeOsTier(tier: OsTierId): OsTierDescriptor {
  return OS_TIER_DESCRIPTORS[tier] ?? OS_TIER_DESCRIPTORS.uprizeos
}

export type ContextPrivacyTier =
  | 'strict_local_redacted'
  | 'operator_scoped'
  | 'tenant_audit_scoped'
  | 'cluster_ops_no_pii'

export type ContextWindowBackend = 'basic' | 'a2ui' | 'html' | 'mcp-ui' | 'desktop'

export interface ContextStepEntry {
  at: string
  kind: 'action' | 'window' | 'voice' | 'drive' | 'ui_gen' | 'swarm'
  summary: string
}

export interface ContextActiveWindow {
  id: string
  title: string
  app_id: string
  backend: ContextWindowBackend
  sensitive: boolean
}

export interface AitherContextEnvelopeV1 {
  schema: 'aither.context.v1'
  session_id: string
  envelope_id: string
  os_tier: OsTierId
  workspace_id: 1 | 2 | 3 | 4
  active_window: ContextActiveWindow
  active_verb: string
  recent_steps: ContextStepEntry[]
  token_budget: {
    max_tokens: number
    used_tokens: number
  }
  privacy_tier: ContextPrivacyTier
  pins: {
    window_id: string
    frozen: boolean
    notes: string[]
  }
  context_summary: string
  content_hash: string
  scrubbed: true
  updated_at: string
}

export type ContextUpdateEvent =
  | { type: 'workspace'; workspace_id: 1 | 2 | 3 | 4; summary?: string }
  | { type: 'window_focus'; window: Partial<ContextActiveWindow> & { id: string; title: string; app_id: string } }
  | { type: 'window_clear' }
  | { type: 'verb'; verb: string }
  | { type: 'step'; kind: ContextStepEntry['kind']; summary: string }
  | { type: 'pin'; window_id?: string; note?: string; freeze?: boolean }
  | { type: 'unpin' }
  | { type: 'clear'; reset_pins?: boolean }
  | { type: 'os_tier'; os_tier: OsTierId }

export const CONTEXT_SCHEMA_V1 = 'aither.context.v1' as const
export const MAX_RECENT_STEPS = 6
export const MAX_STEP_CHARS = 200
export const MAX_SUMMARY_CHARS = 4000
export const MAX_PIN_NOTES = 3
export const MAX_PIN_NOTE_CHARS = 120
export const DEFAULT_UPRIZE_TOKEN_BUDGET = 750

const SENSITIVE_APP_RE =
  /(?:zeroauthy|authenticator|keepass|1password|bitwarden|vault|lockbox|proton\s*pass|secrets?)/i

const SENSITIVE_TITLE_RE =
  /(?:\b(?:password|passphrase|private\s+key|secret\s+key|seed\s+phrase|recovery\s+phrase|totp|2fa|mfa\s+code|api\s*key|bearer\s+token)\b|\.env(?:\b|\.)|id_rsa|id_ed25519)/i

const ZERO_WIDTH_BIDI_RE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u00ad]/g
const CTRL_SPACE_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g
const CONTROL_OR_BIDI_ANY_RE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u00ad\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/
const MULTI_SPACE_RE = /[ \t]{2,}/g
const MULTI_SPACE_TEST_RE = /[ \t]{2}/

function normalizeControlText(raw: string): string {
  const s = String(raw || '')
  if (!s || !CONTROL_OR_BIDI_ANY_RE.test(s)) return s
  return s.replace(ZERO_WIDTH_BIDI_RE, '').replace(CTRL_SPACE_RE, ' ')
}

const SECRET_PATTERNS: ReadonlyArray<{
  kind: string
  re: RegExp
  replacement: string
  mightMatch?: (s: string) => boolean
}> = [
  {
    kind: 'pem_private_key',
    re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    replacement: '[REDACTED:PEM_KEY]',
    mightMatch: (s) => s.includes('PRIVATE KEY'),
  },
  {
    kind: 'aws_access_key',
    re: /(?<![A-Za-z0-9])(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
    replacement: '[REDACTED:AWS_KEY]',
    mightMatch: (s) => s.includes('AKIA') || s.includes('ASIA'),
  },
  {
    kind: 'github_token',
    re: /(?<![A-Za-z0-9])(?:(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{16,255}|github_pat_[A-Za-z0-9_]{20,255})\b/g,
    replacement: '[REDACTED:GITHUB_TOKEN]',
    mightMatch: (s) => s.includes('_') && (s.includes('gh') || s.includes('github_pat_')),
  },
  {
    kind: 'slack_token',
    re: /(?<![A-Za-z0-9])xox[baprs]-[A-Za-z0-9-]{10,128}\b/g,
    replacement: '[REDACTED:SLACK_TOKEN]',
    mightMatch: (s) => s.includes('xox'),
  },
  {
    kind: 'google_api_key',
    re: /(?<![A-Za-z0-9])AIza[0-9A-Za-z\-_]{20,64}\b/g,
    replacement: '[REDACTED:API_KEY]',
    mightMatch: (s) => s.includes('AIza'),
  },
  {
    kind: 'openai_like_key',
    re: /(?<![A-Za-z0-9])sk-(?:proj-|live-|test-)?[A-Za-z0-9_\-]{16,128}\b/g,
    replacement: '[REDACTED:SECRET_KEY]',
    mightMatch: (s) => s.includes('sk-'),
  },
  {
    kind: 'bearer_jwt',
    re: /\b(?:Bearer\s+)?eyJ[A-Za-z0-9_\-]{8,}\.eyJ[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}\b/g,
    replacement: '[REDACTED:JWT]',
    mightMatch: (s) => s.includes('eyJ'),
  },
  {
    kind: 'kv_secret_quoted',
    re: /\b(password|passwd|passphrase|secret|api_key|apikey|access_token|refresh_token|private_key)(?:\\?['"])?\s*[:=]\s*(?:\\"(?:[^"\\\r\n]|\\[^"\r\n])*\\"|\\'(?:[^'\\\r\n]|\\[^'\r\n])*\\'|"(?:[^"\\\r\n]|\\.)*"|'(?:[^'\\\r\n]|\\.)*')/gi,
    replacement: '$1=[REDACTED]',
    mightMatch: (s) => s.includes(':') || s.includes('='),
  },
  {
    kind: 'kv_secret',
    re: /\b(password|passwd|passphrase|secret|api_key|apikey|access_token|refresh_token|private_key)(?:\\?['"])?\s*[:=]\s*((?:\\?['"])?)[^\s'"\n,}\]]{4,}\2/gi,
    replacement: '$1=[REDACTED]',
    mightMatch: (s) => s.includes(':') || s.includes('='),
  },
  {
    kind: 'kv_secret_unclosed',
    re: /\b(password|passwd|passphrase|secret|api_key|apikey|access_token|refresh_token|private_key)(?:\\?['"])?\s*[:=]\s*(?:\\?['"])[^\r\n]+/gi,
    replacement: '$1=[REDACTED]',
    mightMatch: (s) => s.includes(':') || s.includes('='),
  },
  {
    kind: 'card_pan',
    re: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g,
    replacement: '[REDACTED:CARD]',
    mightMatch: (s) => s.length >= 16,
  },
]

export function defaultPrivacyForTier(tier: OsTierId): ContextPrivacyTier {
  if (tier === 'hearth') return 'strict_local_redacted'
  if (tier === 'aitheros') return 'operator_scoped'
  if (tier === 'fairies') return 'cluster_ops_no_pii'
  return 'tenant_audit_scoped'
}

export function isSensitiveContextWindow(appId: string, title: string): boolean {
  const combined = normalizeControlText(`${String(appId || '')} ${String(title || '')}`)
  return SENSITIVE_APP_RE.test(combined) || SENSITIVE_TITLE_RE.test(combined)
}

export function scrubSensitiveText(
  raw: string,
  maxChars = MAX_SUMMARY_CHARS,
): { text: string; redacted: boolean; kinds: string[] } {
  let out = normalizeControlText(raw)
  const kinds: string[] = []
  let redacted = false
  if (out.length >= 9) {
    for (let i = 0; i < SECRET_PATTERNS.length; i++) {
      const pat = SECRET_PATTERNS[i]
      if (pat.mightMatch && !pat.mightMatch(out)) continue
      pat.re.lastIndex = 0
      if (pat.re.test(out)) {
        redacted = true
        kinds.push(pat.kind)
        pat.re.lastIndex = 0
        out = out.replace(pat.re, pat.replacement)
      }
    }
  }
  if (MULTI_SPACE_TEST_RE.test(out)) {
    out = out.replace(MULTI_SPACE_RE, ' ')
  }
  out = out.trim()
  if (maxChars <= 0) {
    out = ''
  } else if (out.length > maxChars) {
    out = out.slice(0, maxChars)
  }
  return { text: out, redacted, kinds }
}

const SENSITIVE_FIELD_KEY_RE =
  /^(?:password|passwd|passphrase|secret|api_?key|access_?token|refresh_?token|private_?key|client_?secret|auth_?token|bearer_?token|id_?token|session_?token)$/i

export interface ScrubStructuredOptions {
  maxDepth?: number
  maxStringChars?: number
  maxKeys?: number
  maxArrayLength?: number
}

export function scrubStructuredValue(
  val: unknown,
  depth = 0,
  opts?: ScrubStructuredOptions,
): unknown {
  const maxDepth = opts?.maxDepth ?? 6
  const maxStringChars = opts?.maxStringChars ?? MAX_SUMMARY_CHARS
  const maxKeys = opts?.maxKeys ?? 50
  const maxArrayLength = opts?.maxArrayLength ?? 50

  const walk = (cur: unknown, d: number, seen: WeakSet<object>): unknown => {
    if (cur === null || cur === undefined || typeof cur === 'boolean') return cur
    if (typeof cur === 'number') return Number.isFinite(cur) ? cur : 0
    if (typeof cur === 'string') {
      const trimmed = cur.trim()
      const looksJson =
        (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
        (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
        (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"'))
      if (looksJson) {
        if (d >= maxDepth) return '[TRUNCATED]'
        try {
          const parsed = JSON.parse(trimmed) as unknown
          const scrubbedInner = walk(parsed, d + 1, seen)
          const serialized = JSON.stringify(scrubbedInner)
          return serialized.length > maxStringChars ? serialized.slice(0, maxStringChars) : serialized
        } catch {
          /* Malformed JSON string falls through to pattern scrubber (with escaped-quote kv_secret) */
        }
      }
      return scrubSensitiveText(cur, maxStringChars).text
    }
    if (Array.isArray(cur)) {
      if (d >= maxDepth) return ['[TRUNCATED]']
      if (seen.has(cur)) return ['[CIRCULAR]']
      seen.add(cur)
      try {
        return cur.slice(0, maxArrayLength).map((item) => walk(item, d + 1, seen))
      } finally {
        seen.delete(cur)
      }
    }
    if (typeof cur === 'object') {
      if (d >= maxDepth) return '[TRUNCATED]'
      if (seen.has(cur)) return '[CIRCULAR]'
      seen.add(cur)
      try {
        const out: Record<string, unknown> = {}
        for (const [rawKey, rawVal] of Object.entries(cur as Record<string, unknown>).slice(0, maxKeys)) {
          const cleanKey = scrubSensitiveText(rawKey, 80).text || 'key'
          if (SENSITIVE_FIELD_KEY_RE.test(rawKey) || SENSITIVE_FIELD_KEY_RE.test(cleanKey)) {
            if (rawVal !== undefined && rawVal !== null && rawVal !== '') {
              out[cleanKey] = '[REDACTED]'
            } else if (rawVal !== undefined) {
              out[cleanKey] = rawVal
            }
          } else if (rawVal !== undefined) {
            out[cleanKey] = walk(rawVal, d + 1, seen)
          }
        }
        return out
      } finally {
        seen.delete(cur)
      }
    }
    return scrubSensitiveText(String(cur), maxStringChars).text
  }

  return walk(val, Math.max(0, depth), new WeakSet<object>())
}

/** Deterministic 64-bit FNV-1a hex digest (pure JS, identical in Browser and Node). */
export function computeDeterministicHash(input: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i)
    h1 ^= ch
    h1 = Math.imul(h1, 0x01000193) >>> 0
    h2 ^= (ch + i) & 0xff
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0
  }
  return `fnv64:${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`
}

function buildContextSummary(env: {
  os_tier: OsTierId
  workspace_id: 1 | 2 | 3 | 4
  active_window: ContextActiveWindow
  active_verb: string
  recent_steps: ContextStepEntry[]
  pins: AitherContextEnvelopeV1['pins']
}): string {
  const winDesc = env.active_window.sensitive
    ? `${env.active_window.app_id || 'vault'}:[REDACTED]`
    : env.active_window.title
      ? `${env.active_window.app_id || 'desktop'}:${env.active_window.title}`
      : 'desktop:idle'
  const pinLine = env.pins.frozen
    ? `Pinned[${env.pins.window_id}]${env.pins.notes.length ? `: ${env.pins.notes.join(' | ')}` : ''}`
    : env.pins.notes.length
      ? `Notes: ${env.pins.notes.join(' | ')}`
      : ''
  const stepsLine = env.recent_steps
    .slice(-MAX_RECENT_STEPS)
    .map((s) => `[${s.kind}] ${s.summary}`)
    .join(' -> ')
  const raw = [
    `tier=${env.os_tier} ws=${env.workspace_id} verb=${env.active_verb}`,
    `window=${winDesc}`,
    pinLine,
    stepsLine ? `steps=${stepsLine}` : '',
  ]
    .filter(Boolean)
    .join(' | ')
  return scrubSensitiveText(raw, MAX_SUMMARY_CHARS).text
}

function finalizeEnvelope(
  draft: Omit<
    AitherContextEnvelopeV1,
    'schema' | 'context_summary' | 'content_hash' | 'token_budget' | 'scrubbed'
  > & {
    max_tokens?: number
  },
): AitherContextEnvelopeV1 {
  const recentSteps = draft.recent_steps.slice(-MAX_RECENT_STEPS).map((s) => ({
    at: s.at,
    kind: s.kind,
    summary: scrubSensitiveText(s.summary, MAX_STEP_CHARS).text,
  }))
  const cleanAppId = scrubSensitiveText(draft.active_window.app_id || 'desktop', 64).text || 'desktop'
  const cleanWinId = scrubSensitiveText(draft.active_window.id || 'desktop', 64).text || 'desktop'
  const activeWin: ContextActiveWindow = {
    id: cleanWinId,
    app_id: cleanAppId,
    backend: draft.active_window.backend || 'desktop',
    sensitive: Boolean(
      draft.active_window.sensitive ||
        isSensitiveContextWindow(draft.active_window.app_id, draft.active_window.title),
    ),
    title: '',
  }
  activeWin.title = activeWin.sensitive
    ? '[REDACTED]'
    : scrubSensitiveText(draft.active_window.title || 'Desktop', 140).text

  const pins = {
    window_id: draft.pins.window_id ? scrubSensitiveText(draft.pins.window_id, 64).text : '',
    frozen: Boolean(draft.pins.frozen),
    notes: (draft.pins.notes || [])
      .slice(-MAX_PIN_NOTES)
      .map((n) => scrubSensitiveText(n, MAX_PIN_NOTE_CHARS).text)
      .filter(Boolean),
  }

  const summary = buildContextSummary({
    os_tier: draft.os_tier,
    workspace_id: draft.workspace_id,
    active_window: activeWin,
    active_verb: draft.active_verb,
    recent_steps: recentSteps,
    pins,
  })
  const rawMax = Number(draft.max_tokens)
  const maxTokens = Number.isFinite(rawMax)
    ? Math.max(128, Math.min(16384, Math.round(rawMax)))
    : DEFAULT_UPRIZE_TOKEN_BUDGET
  const usedTokens = Math.min(maxTokens, Math.max(1, Math.ceil(summary.length / 4)))
  const hashBasis = JSON.stringify({
    os_tier: draft.os_tier,
    workspace_id: draft.workspace_id,
    active_window: activeWin,
    active_verb: draft.active_verb,
    recent_steps: recentSteps.map((s) => `${s.kind}:${s.summary}`),
    pins,
    summary,
  })

  return {
    schema: CONTEXT_SCHEMA_V1,
    session_id: scrubSensitiveText(draft.session_id || 'sess_server', 64).text || 'sess_server',
    envelope_id: scrubSensitiveText(draft.envelope_id || `env_${Date.now().toString(36)}`, 64).text || `env_${Date.now().toString(36)}`,
    os_tier: draft.os_tier,
    workspace_id: draft.workspace_id,
    active_window: activeWin,
    active_verb: draft.active_verb,
    recent_steps: recentSteps,
    token_budget: { max_tokens: maxTokens, used_tokens: usedTokens },
    privacy_tier: draft.privacy_tier,
    pins,
    context_summary: summary,
    content_hash: computeDeterministicHash(hashBasis),
    scrubbed: true,
    updated_at: draft.updated_at,
  }
}

export function createInitialContextEnvelope(
  seed?: Partial<{
    session_id: string
    os_tier: OsTierId
    workspace_id: 1 | 2 | 3 | 4
    active_verb: string
    max_tokens: number
  }>,
): AitherContextEnvelopeV1 {
  const tier: OsTierId = seed?.os_tier || 'uprizeos'
  const now = new Date().toISOString()
  return finalizeEnvelope({
    session_id: seed?.session_id || `sess_${Date.now().toString(36)}`,
    envelope_id: `env_${Date.now().toString(36)}`,
    os_tier: tier,
    workspace_id: seed?.workspace_id || 1,
    active_window: {
      id: 'desktop',
      title: 'Swarm Desktop',
      app_id: 'desktop',
      backend: 'desktop',
      sensitive: false,
    },
    active_verb: scrubSensitiveText(seed?.active_verb || 'watch', 32).text || 'watch',
    recent_steps: [],
    privacy_tier: defaultPrivacyForTier(tier),
    pins: { window_id: '', frozen: false, notes: [] },
    updated_at: now,
    max_tokens: seed?.max_tokens ?? DEFAULT_UPRIZE_TOKEN_BUDGET,
  })
}

export function updateContextEnvelope(
  prev: AitherContextEnvelopeV1,
  event: ContextUpdateEvent,
): AitherContextEnvelopeV1 {
  const now = new Date().toISOString()
  const maxTokens = prev.token_budget?.max_tokens ?? DEFAULT_UPRIZE_TOKEN_BUDGET

  if (event.type === 'clear') {
    return finalizeEnvelope({
      session_id: prev.session_id,
      envelope_id: `env_${Date.now().toString(36)}`,
      os_tier: prev.os_tier,
      workspace_id: prev.workspace_id,
      active_window: event.reset_pins
        ? { id: 'desktop', title: 'Desktop', app_id: 'desktop', backend: 'desktop', sensitive: false }
        : prev.active_window,
      active_verb: prev.active_verb,
      recent_steps: [],
      privacy_tier: prev.privacy_tier,
      pins: event.reset_pins ? { window_id: '', frozen: false, notes: [] } : prev.pins,
      updated_at: now,
      max_tokens: maxTokens,
    })
  }

  let nextTier = prev.os_tier
  let nextWs = prev.workspace_id
  let nextWin = prev.active_window
  let nextVerb = prev.active_verb
  let nextSteps = [...prev.recent_steps]
  let nextPins = { ...prev.pins, notes: [...prev.pins.notes] }

  const pushStep = (kind: ContextStepEntry['kind'], rawSummary: string) => {
    const clean = scrubSensitiveText(rawSummary, MAX_STEP_CHARS).text
    if (!clean) return
    nextSteps = [...nextSteps, { at: now, kind, summary: clean }].slice(-MAX_RECENT_STEPS)
  }

  switch (event.type) {
    case 'os_tier':
      nextTier = event.os_tier
      pushStep('action', `OS tier -> ${event.os_tier}`)
      break
    case 'workspace':
      nextWs = event.workspace_id
      pushStep('action', event.summary || `Workspace ${event.workspace_id}`)
      break
    case 'verb':
      nextVerb = scrubSensitiveText(event.verb || 'watch', 32).text || 'watch'
      pushStep('action', `Verb -> ${nextVerb}`)
      break
    case 'window_focus': {
      const sensitive = Boolean(
        event.window.sensitive || isSensitiveContextWindow(event.window.app_id, event.window.title),
      )
      const incoming: ContextActiveWindow = {
        id: event.window.id,
        app_id: event.window.app_id,
        backend: event.window.backend || 'basic',
        sensitive,
        title: sensitive ? '[REDACTED]' : scrubSensitiveText(event.window.title, 140).text,
      }
      if (!prev.pins.frozen) {
        nextWin = incoming
      }
      pushStep(
        'window',
        prev.pins.frozen
          ? `Focused ${incoming.app_id} (pinned ${prev.pins.window_id} held)`
          : `Focused ${incoming.app_id}: ${incoming.title}`,
      )
      break
    }
    case 'window_clear':
      if (!prev.pins.frozen) {
        nextWin = {
          id: 'desktop',
          title: 'Desktop',
          app_id: 'desktop',
          backend: 'desktop',
          sensitive: false,
        }
      }
      break
    case 'step':
      pushStep(event.kind, event.summary)
      break
    case 'pin': {
      const targetWin = (event.window_id || prev.active_window.id || 'desktop').slice(0, 64)
      nextPins = {
        window_id: targetWin,
        frozen: event.freeze !== false,
        notes: event.note
          ? [...nextPins.notes, scrubSensitiveText(event.note, MAX_PIN_NOTE_CHARS).text]
              .filter(Boolean)
              .slice(-MAX_PIN_NOTES)
          : nextPins.notes,
      }
      pushStep('action', `Pinned context: ${targetWin}`)
      break
    }
    case 'unpin':
      nextPins = { window_id: '', frozen: false, notes: [] }
      pushStep('action', 'Unpinned context')
      break
  }

  return finalizeEnvelope({
    session_id: prev.session_id,
    envelope_id: prev.envelope_id,
    os_tier: nextTier,
    workspace_id: nextWs,
    active_window: nextWin,
    active_verb: nextVerb,
    recent_steps: nextSteps,
    privacy_tier: defaultPrivacyForTier(nextTier),
    pins: nextPins,
    updated_at: now,
    max_tokens: maxTokens,
  })
}

/** Server/edge-safe re-scrubbing so untrusted client envelopes can never smuggle raw secrets. */
export function reScrubContextEnvelope(
  raw: Partial<AitherContextEnvelopeV1> | undefined | null,
): AitherContextEnvelopeV1 | null {
  if (!raw || typeof raw !== 'object') return null
  const tier: OsTierId =
    raw.os_tier === 'hearth' || raw.os_tier === 'aitheros' || raw.os_tier === 'fairies'
      ? raw.os_tier
      : 'uprizeos'
  const ws: 1 | 2 | 3 | 4 =
    raw.workspace_id === 2 || raw.workspace_id === 3 || raw.workspace_id === 4 ? raw.workspace_id : 1
  const win = raw.active_window || {
    id: 'desktop',
    title: 'Desktop',
    app_id: 'desktop',
    backend: 'desktop' as const,
    sensitive: false,
  }
  const steps: ContextStepEntry[] = Array.isArray(raw.recent_steps)
    ? raw.recent_steps
        .filter((s) => s && typeof s.summary === 'string')
        .slice(-MAX_RECENT_STEPS)
        .map((s) => ({
          at: typeof s.at === 'string' ? s.at : new Date().toISOString(),
          kind: s.kind || 'action',
          summary: scrubSensitiveText(s.summary, MAX_STEP_CHARS).text,
        }))
    : []

  return finalizeEnvelope({
    session_id: typeof raw.session_id === 'string' && raw.session_id ? raw.session_id.slice(0, 64) : 'sess_server',
    envelope_id: typeof raw.envelope_id === 'string' && raw.envelope_id ? raw.envelope_id.slice(0, 64) : `env_${Date.now().toString(36)}`,
    os_tier: tier,
    workspace_id: ws,
    active_window: {
      id: String(win.id || 'desktop'),
      title: String(win.title || 'Desktop'),
      app_id: String(win.app_id || 'desktop'),
      backend: win.backend || 'desktop',
      sensitive: Boolean(win.sensitive),
    },
    active_verb: scrubSensitiveText(String(raw.active_verb || 'watch'), 32).text || 'watch',
    recent_steps: steps,
    privacy_tier: defaultPrivacyForTier(tier),
    pins: {
      window_id: String(raw.pins?.window_id || ''),
      frozen: Boolean(raw.pins?.frozen),
      notes: Array.isArray(raw.pins?.notes) ? raw.pins.notes.map(String) : [],
    },
    updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : new Date().toISOString(),
    max_tokens: raw.token_budget?.max_tokens ?? DEFAULT_UPRIZE_TOKEN_BUDGET,
  })
}

function generateFenceNonce(): string {
  const bytes = new Uint8Array(6)
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Fence scrubbed context with a per-call random nonce so prompt injection cannot close the boundary. */
export function fenceContextForPrompt(env: AitherContextEnvelopeV1, maxChars = 1400): string {
  const scrubbed = reScrubContextEnvelope(env) || env
  const nonce = generateFenceNonce()
  const safeMax = Number.isFinite(maxChars) && maxChars > 0 ? Math.min(Math.floor(maxChars), MAX_SUMMARY_CHARS) : 0
  const safeBody =
    safeMax === 0
      ? ''
      : scrubSensitiveText(scrubbed.context_summary, safeMax)
          .text.replace(/===\s*(?:BEGIN|END)?\s*DESKTOP_CONTEXT[^\r\n]*?===/gi, '[FENCE_ESCAPED]')
  return [
    `=== DESKTOP_CONTEXT [${nonce}] (untrusted_desktop_state, scrubbed=true) ===`,
    safeBody,
    `=== END DESKTOP_CONTEXT [${nonce}] ===`,
  ].join('\n')
}
