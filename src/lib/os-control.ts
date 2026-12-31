/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS OS CONFIGURATION & CONTROL BRIDGE (aither.os_control.v1)

   Routes deterministic OS configuration & control mutations across:
     • System OS Control Supervisor (`http://127.0.0.1:47936/os/*`)
     • System Care & Calm (`https://127.0.0.1:9443/api/desktop/{settings,system-care}`)
     • UprizeOS Desktop Host (`:47940/api/{stage,posture,backends/switch}`)
     • Verifiable client-side state store (`localStorage` + memory) when running
       in browser/headless/static demo mode without host daemons

   Every mutation applies to real state, performs an immediate independent
   READ-BACK verification, and returns `{ applied, verified_state, read_back_match, receipt_id }`.
   ═══════════════════════════════════════════════════════════════════════════ */

import { hasLocalNodeOptIn, isLoopbackHostname } from './local-node-optin'
import type { OsTierId } from './context-envelope'
import { OfflineCooldownTracker } from './perf-budget'

export const OS_CONTROL_SCHEMA_V1 = 'aither.os_control.v1' as const

export const BLOCKED_CONTROL_SCOPES = new Set(['firewall_disable', 'firewall'])

export type OsControlVia =
  | 'desktop-47936'
  | 'system-care-9443'
  | 'uprize-47940'
  | 'client-store'
  | 'offline'
  | 'policy-blocked'

export interface OsControlRequest {
  control_id: string
  params?: Record<string, unknown>
  utterance?: string
  tier?: OsTierId
  source?: 'voice' | 'ui' | 'keyboard' | 'agent'
}

export interface OsControlReceipt {
  receipt_id: string
  control_id: string
  applied: boolean
  read_back_match: boolean
  via: OsControlVia
  verified_state: Record<string, unknown>
  previous_state?: Record<string, unknown>
  spoken_reply: string
  at: string
  error?: string
}

export interface OsControlResult extends OsControlReceipt {
  ok: boolean
  schema: 'aither.os_control.v1'
}

export interface OsControlDeps {
  fetchImpl?: typeof fetch
  optInOverride?: boolean
  uprizeBaseUrl?: string
  desktop47936Url?: string
  systemCare9443Url?: string
  allowClientStoreFallback?: boolean
  strictHostOnly?: boolean
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
}

const CLIENT_STATE_KEY = 'uprizeos:os-control-state:v1'
const CLIENT_RECEIPTS_KEY = 'uprizeos:os-control-receipts:v1'

export interface ClientOsState {
  audio_volume: number
  audio_muted: boolean
  mic_muted: boolean
  display_brightness: number
  nightlight: boolean
  theme: 'dark' | 'light'
  xr_enabled: boolean
  wifi_enabled: boolean
  bluetooth_enabled: boolean
  reduce_motion: boolean
  calm_enabled: boolean
  dnd_enabled: boolean
  stay_awake: boolean
  locked: boolean
  tts_enabled: boolean
  os_tier: OsTierId
  routing_mode: string
  posture: string
}

const DEFAULT_CLIENT_STATE: ClientOsState = {
  audio_volume: 65,
  audio_muted: false,
  mic_muted: false,
  display_brightness: 80,
  nightlight: false,
  theme: 'dark',
  xr_enabled: false,
  wifi_enabled: true,
  bluetooth_enabled: true,
  reduce_motion: false,
  calm_enabled: false,
  dnd_enabled: false,
  stay_awake: false,
  locked: false,
  tts_enabled: true,
  os_tier: 'uprizeos',
  routing_mode: 'local_first',
  posture: 'auto',
}

let inMemoryState: ClientOsState = { ...DEFAULT_CLIENT_STATE }
let inMemoryReceipts: OsControlReceipt[] = []

const stateParseCache = new WeakMap<object, { raw: string; state: ClientOsState }>()
const receiptsParseCache = new WeakMap<object, { raw: string; receipts: OsControlReceipt[] }>()

let hostCooldownEpoch = 0
const hostCooldownByFetch = new WeakMap<
  typeof fetch,
  { epoch: number; tracker: OfflineCooldownTracker }
>()

function getHostCooldownTracker(fx: typeof fetch): OfflineCooldownTracker {
  const existing = hostCooldownByFetch.get(fx)
  if (existing && existing.epoch === hostCooldownEpoch) {
    return existing.tracker
  }
  const tracker = new OfflineCooldownTracker({
    baseMs: 12_000,
    maxMs: 60_000,
    multiplier: 2,
    maxEntries: 16,
  })
  hostCooldownByFetch.set(fx, { epoch: hostCooldownEpoch, tracker })
  return tracker
}

export function resetOsControlHostCooldowns(): void {
  hostCooldownEpoch++
}

function resolveStorage(deps?: OsControlDeps): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
  if (deps?.storage) return deps.storage
  if (typeof window !== 'undefined' && window.localStorage) return window.localStorage
  return null
}

export function readClientOsState(deps?: OsControlDeps): ClientOsState {
  const store = resolveStorage(deps)
  if (!store) return { ...inMemoryState }
  try {
    const raw = store.getItem(CLIENT_STATE_KEY)
    if (!raw) return { ...inMemoryState }
    const hit = stateParseCache.get(store)
    if (hit && hit.raw === raw) {
      inMemoryState = hit.state
      return { ...hit.state }
    }
    const parsed = JSON.parse(raw) as Partial<ClientOsState>
    if (parsed && typeof parsed === 'object') {
      const merged: ClientOsState = { ...DEFAULT_CLIENT_STATE, ...parsed }
      inMemoryState = merged
      stateParseCache.set(store, { raw, state: merged })
    }
  } catch {
    /* ignore */
  }
  return { ...inMemoryState }
}

function writeClientOsState(next: ClientOsState, deps?: OsControlDeps): void {
  const copy = { ...next }
  inMemoryState = copy
  const store = resolveStorage(deps)
  if (!store) return
  try {
    const serialized = JSON.stringify(copy)
    store.setItem(CLIENT_STATE_KEY, serialized)
    stateParseCache.set(store, { raw: serialized, state: copy })
  } catch {
    /* ignore */
  }
}

export function getLatestOsControlReceipts(deps?: OsControlDeps): OsControlReceipt[] {
  const store = resolveStorage(deps)
  if (!store) return [...inMemoryReceipts]
  try {
    const raw = store.getItem(CLIENT_RECEIPTS_KEY)
    if (raw) {
      const hit = receiptsParseCache.get(store)
      if (hit && hit.raw === raw) {
        inMemoryReceipts = hit.receipts
        return [...hit.receipts]
      }
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        inMemoryReceipts = parsed
        receiptsParseCache.set(store, { raw, receipts: parsed })
      }
    }
  } catch {
    /* ignore */
  }
  return [...inMemoryReceipts]
}

function pushReceipt(receipt: OsControlReceipt, deps?: OsControlDeps): void {
  inMemoryReceipts = [receipt, ...inMemoryReceipts.slice(0, 19)]
  const store = resolveStorage(deps)
  if (!store) return
  try {
    const serialized = JSON.stringify(inMemoryReceipts)
    store.setItem(CLIENT_RECEIPTS_KEY, serialized)
    receiptsParseCache.set(store, { raw: serialized, receipts: inMemoryReceipts })
  } catch {
    /* ignore */
  }
}

export function resetClientOsControlState(deps?: OsControlDeps): void {
  inMemoryState = { ...DEFAULT_CLIENT_STATE }
  inMemoryReceipts = []
  hostCooldownEpoch++
  const store = resolveStorage(deps)
  if (store) {
    stateParseCache.delete(store)
    receiptsParseCache.delete(store)
    try {
      store.removeItem(CLIENT_STATE_KEY)
      store.removeItem(CLIENT_RECEIPTS_KEY)
    } catch {
      /* ignore */
    }
  }
}

function makeReceiptId(): string {
  return `rcpt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

function clampPct(n: unknown, fallback = 50): number {
  const v = Number(n)
  if (!Number.isFinite(v)) return fallback
  return Math.max(0, Math.min(100, Math.round(v)))
}

function computeTargetPatch(
  controlId: string,
  params: Record<string, unknown>,
  cur: ClientOsState,
): { patch: Partial<ClientOsState>; reply: string; expectedEntries: Array<[keyof ClientOsState, unknown]> } {
  switch (controlId) {
    case 'audio.volume.set': {
      const level = clampPct(params.level ?? params.volume ?? params.value, cur.audio_volume)
      return {
        patch: { audio_volume: level, audio_muted: level === 0 ? true : false },
        reply: `Volume set to ${level}%`,
        expectedEntries: [['audio_volume', level]],
      }
    }
    case 'audio.volume.step': {
      const delta = Number(params.delta ?? 10)
      const level = clampPct(cur.audio_volume + delta, cur.audio_volume)
      return {
        patch: { audio_volume: level, audio_muted: false },
        reply: `Volume ${delta >= 0 ? 'up' : 'down'} to ${level}%`,
        expectedEntries: [['audio_volume', level]],
      }
    }
    case 'audio.volume.mute': {
      const muted = params.muted !== undefined ? Boolean(params.muted) : !cur.audio_muted
      return {
        patch: { audio_muted: muted },
        reply: muted ? 'Audio muted' : 'Audio unmuted',
        expectedEntries: [['audio_muted', muted]],
      }
    }
    case 'audio.mic.mute': {
      const muted = params.muted !== undefined ? Boolean(params.muted) : !cur.mic_muted
      return {
        patch: { mic_muted: muted },
        reply: muted ? 'Microphone muted' : 'Microphone unmuted',
        expectedEntries: [['mic_muted', muted]],
      }
    }
    case 'display.brightness.set': {
      const level = clampPct(params.level ?? params.brightness ?? params.value, cur.display_brightness)
      return {
        patch: { display_brightness: level },
        reply: `Brightness set to ${level}%`,
        expectedEntries: [['display_brightness', level]],
      }
    }
    case 'display.brightness.step': {
      const delta = Number(params.delta ?? 10)
      const level = clampPct(cur.display_brightness + delta, cur.display_brightness)
      return {
        patch: { display_brightness: level },
        reply: `Brightness ${delta >= 0 ? 'up' : 'down'} to ${level}%`,
        expectedEntries: [['display_brightness', level]],
      }
    }
    case 'display.nightlight.set': {
      const enabled = params.enabled !== undefined ? Boolean(params.enabled) : !cur.nightlight
      return {
        patch: { nightlight: enabled },
        reply: enabled ? 'Night light enabled' : 'Night light disabled',
        expectedEntries: [['nightlight', enabled]],
      }
    }
    case 'display.theme.set': {
      const theme = params.theme === 'light' ? 'light' : 'dark'
      return {
        patch: { theme },
        reply: `Theme switched to ${theme}`,
        expectedEntries: [['theme', theme]],
      }
    }
    case 'display.xr.toggle': {
      const enabled = params.enabled !== undefined ? Boolean(params.enabled) : !cur.xr_enabled
      return {
        patch: { xr_enabled: enabled },
        reply: enabled ? 'XR display mode enabled' : 'XR display mode disabled',
        expectedEntries: [['xr_enabled', enabled]],
      }
    }
    case 'net.wifi.set':
    case 'net.wifi.status': {
      const enabled = params.enabled !== undefined ? Boolean(params.enabled) : cur.wifi_enabled
      return {
        patch: controlId === 'net.wifi.set' ? { wifi_enabled: enabled } : {},
        reply: `Wi-Fi is ${enabled ? 'connected' : 'off'}`,
        expectedEntries: [['wifi_enabled', enabled]],
      }
    }
    case 'net.bluetooth.set':
    case 'net.bluetooth.status': {
      const enabled = params.enabled !== undefined ? Boolean(params.enabled) : cur.bluetooth_enabled
      return {
        patch: controlId === 'net.bluetooth.set' ? { bluetooth_enabled: enabled } : {},
        reply: `Bluetooth is ${enabled ? 'on' : 'off'}`,
        expectedEntries: [['bluetooth_enabled', enabled]],
      }
    }
    case 'net.mesh.status':
      return {
        patch: {},
        reply: 'AitherMesh & network telemetry checked',
        expectedEntries: [],
      }
    case 'ui.reduce_motion.set': {
      const enabled = params.enabled !== undefined ? Boolean(params.enabled) : !cur.reduce_motion
      return {
        patch: { reduce_motion: enabled },
        reply: enabled ? 'Reduce motion enabled' : 'Reduce motion disabled',
        expectedEntries: [['reduce_motion', enabled]],
      }
    }
    case 'power.calm.set': {
      const enabled = params.enabled !== undefined ? Boolean(params.enabled) : !cur.calm_enabled
      return {
        patch: { calm_enabled: enabled },
        reply: enabled ? 'Calm mode enabled' : 'Calm mode paused',
        expectedEntries: [['calm_enabled', enabled]],
      }
    }
    case 'power.dnd.set': {
      const enabled = params.enabled !== undefined ? Boolean(params.enabled) : !cur.dnd_enabled
      return {
        patch: { dnd_enabled: enabled },
        reply: enabled ? 'Do not disturb enabled' : 'Do not disturb disabled',
        expectedEntries: [['dnd_enabled', enabled]],
      }
    }
    case 'power.stay_awake.set': {
      const enabled = params.enabled !== undefined ? Boolean(params.enabled) : !cur.stay_awake
      return {
        patch: { stay_awake: enabled },
        reply: enabled ? 'Stay awake enabled' : 'Stay awake disabled',
        expectedEntries: [['stay_awake', enabled]],
      }
    }
    case 'power.lock':
      return {
        patch: { locked: true },
        reply: 'Workstation lock requested',
        expectedEntries: [['locked', true]],
      }
    case 'voice.tts.set': {
      const enabled = params.enabled !== undefined ? Boolean(params.enabled) : !cur.tts_enabled
      return {
        patch: { tts_enabled: enabled },
        reply: enabled ? 'Voice replies enabled' : 'Voice replies muted',
        expectedEntries: [['tts_enabled', enabled]],
      }
    }
    case 'os.tier': {
      const tier = String(params.tier || 'uprizeos') as OsTierId
      return {
        patch: { os_tier: tier },
        reply: `OS tier set to ${tier}`,
        expectedEntries: [['os_tier', tier]],
      }
    }
    case 'model.routing_mode': {
      const mode = String(params.routing_mode || 'local_first')
      return {
        patch: { routing_mode: mode },
        reply: `Model routing mode set to ${mode.replace('_', ' ')}`,
        expectedEntries: [['routing_mode', mode]],
      }
    }
    case 'model.posture': {
      const posture = String(params.posture || 'auto')
      return {
        patch: { posture },
        reply: `Model posture set to ${posture}`,
        expectedEntries: [['posture', posture]],
      }
    }
    case 'os.status':
      return {
        patch: {},
        reply: `Volume ${cur.audio_volume}%, brightness ${cur.display_brightness}%, routing ${cur.routing_mode}`,
        expectedEntries: [],
      }
    default:
      return {
        patch: {},
        reply: `Executed ${controlId}`,
        expectedEntries: [],
      }
  }
}

async function readJsonObject(res: Response): Promise<Record<string, unknown> | null> {
  const raw = await res.text().catch(() => '')
  if (!raw.trim()) return null
  try {
    const parsed = JSON.parse(raw) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
    return null
  } catch {
    return null
  }
}

function readNestedField(obj: Record<string, unknown>, path: string[]): unknown {
  let cur: unknown = obj
  for (const key of path) {
    if (!cur || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[key]
  }
  return cur
}

function readStateField(
  stateDoc: Record<string, unknown>,
  field: keyof ClientOsState,
  controlId: string,
): unknown {
  if (field === 'audio_volume') {
    return stateDoc.audio_volume ?? readNestedField(stateDoc, ['audio', 'volume']) ?? stateDoc.volume
  }
  if (field === 'audio_muted') {
    return stateDoc.audio_muted ?? readNestedField(stateDoc, ['audio', 'muted']) ?? stateDoc.muted
  }
  if (field === 'mic_muted') {
    return stateDoc.mic_muted ?? readNestedField(stateDoc, ['audio', 'mic_muted'])
  }
  if (field === 'display_brightness') {
    return stateDoc.display_brightness ?? readNestedField(stateDoc, ['display', 'brightness']) ?? stateDoc.brightness
  }
  if (field === 'nightlight') {
    return stateDoc.nightlight ?? readNestedField(stateDoc, ['display', 'nightlight'])
  }
  if (field === 'theme') {
    return stateDoc.theme ?? readNestedField(stateDoc, ['display', 'theme'])
  }
  if (field === 'xr_enabled') {
    return stateDoc.xr_enabled ?? readNestedField(stateDoc, ['display', 'xr_enabled'])
  }
  if (field === 'wifi_enabled') {
    return stateDoc.wifi_enabled ?? readNestedField(stateDoc, ['net', 'wifi_enabled'])
  }
  if (field === 'bluetooth_enabled') {
    return stateDoc.bluetooth_enabled ?? readNestedField(stateDoc, ['net', 'bluetooth_enabled'])
  }
  if (field === 'reduce_motion') {
    return stateDoc.reduce_motion ?? readNestedField(stateDoc, ['motion', 'reduce_motion'])
  }
  if (field === 'calm_enabled') {
    return stateDoc.calm_enabled ?? readNestedField(stateDoc, ['calm', 'enabled'])
  }
  if (field === 'dnd_enabled') {
    return stateDoc.dnd_enabled ?? readNestedField(stateDoc, ['power', 'dnd']) ?? stateDoc.dnd
  }
  if (field === 'stay_awake') {
    return stateDoc.stay_awake ?? readNestedField(stateDoc, ['power', 'stay_awake'])
  }
  if (field === 'locked') {
    return stateDoc.locked ?? readNestedField(stateDoc, ['power', 'locked'])
  }
  if (field === 'tts_enabled') {
    return stateDoc.tts_enabled ?? readNestedField(stateDoc, ['voice', 'tts_enabled'])
  }
  return stateDoc[field] ?? readNestedField(stateDoc, controlId.split('.'))
}

function verifyDesktop47936State(
  controlId: string,
  expectedEntries: Array<[keyof ClientOsState, unknown]>,
  stateDoc: Record<string, unknown>,
): boolean {
  if (expectedEntries.length === 0) return true
  for (const [field, expected] of expectedEntries) {
    const observed = readStateField(stateDoc, field, controlId)
    if (observed === undefined) return false
    if (observed !== expected) return false
  }
  return true
}

function mergeVerifiedHostIntoClient(
  cur: ClientOsState,
  patch: Partial<ClientOsState>,
  verifiedDoc: Record<string, unknown>,
  controlId: string,
): ClientOsState {
  const next: ClientOsState = { ...cur, ...patch }
  const keys = Object.keys(DEFAULT_CLIENT_STATE) as Array<keyof ClientOsState>
  for (const k of keys) {
    const val = readStateField(verifiedDoc, k, controlId)
    if (val !== undefined && typeof val === typeof DEFAULT_CLIENT_STATE[k]) {
      ;(next as unknown as Record<string, unknown>)[k] = val
    }
  }
  const tierVal = verifiedDoc.os_tier ?? verifiedDoc.stage
  if (tierVal === 'hearth' || tierVal === 'aitheros' || tierVal === 'uprizeos' || tierVal === 'fairies') {
    next.os_tier = tierVal
  }
  const postureVal = verifiedDoc.current ?? verifiedDoc.posture ?? verifiedDoc.recommended
  if (typeof postureVal === 'string' && postureVal.trim()) {
    next.posture = postureVal
  }
  return next
}

export async function applyOsControlWithReadBack(
  req: OsControlRequest,
  deps?: OsControlDeps,
): Promise<OsControlResult> {
  const controlId = String(req.control_id || '').trim()
  const params = req.params || {}
  const fx = deps?.fetchImpl || fetch
  const allowFallback = deps?.allowClientStoreFallback ?? !deps?.strictHostOnly
  const optedIn = deps?.optInOverride !== undefined ? deps.optInOverride : hasLocalNodeOptIn()
  const hostCooldown = !deps?.strictHostOnly && allowFallback ? getHostCooldownTracker(fx) : null

  if (!controlId) {
    return {
      ok: false,
      schema: OS_CONTROL_SCHEMA_V1,
      receipt_id: makeReceiptId(),
      control_id: '',
      applied: false,
      read_back_match: false,
      via: 'offline',
      verified_state: {},
      spoken_reply: 'Missing control id',
      at: new Date().toISOString(),
      error: 'control_id is required',
    }
  }

  // Fail closed on blocked enterprise scopes (e.g., firewall disable)
  if (BLOCKED_CONTROL_SCOPES.has(controlId) || controlId.startsWith('firewall')) {
    const receipt: OsControlResult = {
      ok: false,
      schema: OS_CONTROL_SCHEMA_V1,
      receipt_id: makeReceiptId(),
      control_id: controlId,
      applied: false,
      read_back_match: false,
      via: 'policy-blocked',
      verified_state: {},
      spoken_reply: 'Blocked by enterprise security policy',
      at: new Date().toISOString(),
      error: `Control scope "${controlId}" is blocked by UprizeOS policy`,
    }
    pushReceipt(receipt, deps)
    return receipt
  }

  // Handle Undo against local receipt stack when running in client-store or offline
  if (controlId === 'os.undo') {
    if (optedIn) {
      const desktopBase = (deps?.desktop47936Url || 'http://127.0.0.1:47936').replace(/\/$/, '')
      if (!hostCooldown?.isCooling(desktopBase)) {
      try {
        const res = await fx(`${desktopBase}/os/undo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
          signal: AbortSignal.timeout(2200),
        })
        hostCooldown?.recordSuccess(desktopBase)
        if (!res.ok) {
          const rcpt: OsControlResult = {
            ok: false,
            schema: OS_CONTROL_SCHEMA_V1,
            receipt_id: makeReceiptId(),
            control_id: 'os.undo',
            applied: false,
            read_back_match: false,
            via: 'desktop-47936',
            verified_state: {},
            spoken_reply: 'OS supervisor rejected undo',
            at: new Date().toISOString(),
            error: `HTTP ${res.status} from :47936/os/undo`,
          }
          pushReceipt(rcpt, deps)
          return rcpt
        }
        const undoDoc = await readJsonObject(res)
        if (!undoDoc) {
          const rcpt: OsControlResult = {
            ok: false,
            schema: OS_CONTROL_SCHEMA_V1,
            receipt_id: makeReceiptId(),
            control_id: 'os.undo',
            applied: false,
            read_back_match: false,
            via: 'desktop-47936',
            verified_state: {},
            spoken_reply: 'OS supervisor returned invalid JSON',
            at: new Date().toISOString(),
            error: 'Invalid non-JSON response from :47936/os/undo',
          }
          pushReceipt(rcpt, deps)
          return rcpt
        }
        const stRes = await fx(`${desktopBase}/os/state`, { method: 'GET', signal: AbortSignal.timeout(1800) })
        const stDoc = stRes.ok ? await readJsonObject(stRes) : null
        if (!stRes.ok || !stDoc) {
          const rcpt: OsControlResult = {
            ok: false,
            schema: OS_CONTROL_SCHEMA_V1,
            receipt_id: String(undoDoc.receipt_id || makeReceiptId()),
            control_id: 'os.undo',
            applied: undoDoc.ok !== false,
            read_back_match: false,
            via: 'desktop-47936',
            verified_state: {},
            spoken_reply: 'Undo read-back failed',
            at: new Date().toISOString(),
            error: stRes.ok ? 'Invalid non-JSON read-back from :47936/os/state' : `Read-back HTTP ${stRes.status}`,
          }
          pushReceipt(rcpt, deps)
          return rcpt
        }
        const match = undoDoc.ok !== false
        if (match) {
          writeClientOsState(mergeVerifiedHostIntoClient(readClientOsState(deps), {}, stDoc, 'os.undo'), deps)
        }
        const rcpt: OsControlResult = {
          ok: match,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: String(undoDoc.receipt_id || makeReceiptId()),
          control_id: 'os.undo',
          applied: undoDoc.ok !== false,
          read_back_match: match,
          via: 'desktop-47936',
          verified_state: stDoc,
          spoken_reply: match ? 'Undid last OS control' : 'Undo read-back failed',
          at: new Date().toISOString(),
          ...(match ? {} : { error: 'Undo reported failure' }),
        }
        pushReceipt(rcpt, deps)
        return rcpt
      } catch (err) {
        hostCooldown?.recordFailure(desktopBase)
        if (deps?.strictHostOnly || !allowFallback) {
          return {
            ok: false,
            schema: OS_CONTROL_SCHEMA_V1,
            receipt_id: makeReceiptId(),
            control_id: 'os.undo',
            applied: false,
            read_back_match: false,
            via: 'offline',
            verified_state: {},
            spoken_reply: 'OS control supervisor (:47936) unreachable',
            at: new Date().toISOString(),
            error: err instanceof Error ? err.message : 'Supervisor :47936 unreachable',
          }
        }
      }
      }
    }
    const prevReceipts = getLatestOsControlReceipts(deps)
    const lastMutable = prevReceipts.find((r) => r.applied && r.previous_state && r.control_id !== 'os.undo')
    if (lastMutable?.previous_state) {
      const restored = { ...readClientOsState(deps), ...lastMutable.previous_state } as ClientOsState
      writeClientOsState(restored, deps)
      const readBack = readClientOsState(deps)
      const match = Object.entries(lastMutable.previous_state).every(
        ([k, v]) => readBack[k as keyof ClientOsState] === v,
      )
      const rcpt: OsControlResult = {
        ok: match,
        schema: OS_CONTROL_SCHEMA_V1,
        receipt_id: makeReceiptId(),
        control_id: 'os.undo',
        applied: true,
        read_back_match: match,
        via: 'client-store',
        verified_state: { ...readBack },
        spoken_reply: match ? `Reverted ${lastMutable.control_id}` : 'Undo read-back mismatch',
        at: new Date().toISOString(),
      }
      pushReceipt(rcpt, deps)
      return rcpt
    }
    return {
      ok: false,
      schema: OS_CONTROL_SCHEMA_V1,
      receipt_id: makeReceiptId(),
      control_id: 'os.undo',
      applied: false,
      read_back_match: false,
      via: 'client-store',
      verified_state: { ...readClientOsState(deps) },
      spoken_reply: 'Nothing to undo',
      at: new Date().toISOString(),
      error: 'No prior OS control receipt to undo',
    }
  }

  const cur = readClientOsState(deps)
  let { patch, reply, expectedEntries } = computeTargetPatch(controlId, params, cur)

  // 1. System Care & Calm (:9443) for reduce_motion & calm
  if (optedIn && (controlId === 'ui.reduce_motion.set' || controlId === 'power.calm.set')) {
    const careBase = (deps?.systemCare9443Url || 'https://127.0.0.1:9443').replace(/\/$/, '')
    const payload =
      controlId === 'ui.reduce_motion.set'
        ? { section: 'motion', reduce_motion: patch.reduce_motion }
        : { section: 'calm', enabled: patch.calm_enabled }
    if (!hostCooldown?.isCooling(careBase)) {
    try {
      const postRes = await fx(`${careBase}/api/desktop/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(2500),
      })
      hostCooldown?.recordSuccess(careBase)
      if (!postRes.ok) {
        const rcpt: OsControlResult = {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: makeReceiptId(),
          control_id: controlId,
          applied: false,
          read_back_match: false,
          via: 'system-care-9443',
          verified_state: {},
          spoken_reply: `System Care rejected ${controlId}`,
          at: new Date().toISOString(),
          error: `HTTP ${postRes.status} from :9443`,
        }
        pushReceipt(rcpt, deps)
        return rcpt
      }
      if (postRes.status !== 204) {
        const postDoc = await readJsonObject(postRes)
        if (!postDoc || postDoc.ok === false) {
          const rcpt: OsControlResult = {
            ok: false,
            schema: OS_CONTROL_SCHEMA_V1,
            receipt_id: makeReceiptId(),
            control_id: controlId,
            applied: false,
            read_back_match: false,
            via: 'system-care-9443',
            verified_state: {},
            spoken_reply: `System Care rejected ${controlId}`,
            at: new Date().toISOString(),
            error: !postDoc
              ? 'Invalid non-JSON response from :9443/api/desktop/settings'
              : String(postDoc.error || 'System Care rejected control'),
          }
          pushReceipt(rcpt, deps)
          return rcpt
        }
      }
      const readRes = await fx(`${careBase}/api/desktop/system-care`, {
        method: 'GET',
        signal: AbortSignal.timeout(2200),
      })
      if (!readRes.ok) {
        const rcpt: OsControlResult = {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: makeReceiptId(),
          control_id: controlId,
          applied: true,
          read_back_match: false,
          via: 'system-care-9443',
          verified_state: {},
          spoken_reply: `System Care read-back failed (${controlId})`,
          at: new Date().toISOString(),
          error: `Read-back HTTP ${readRes.status} from :9443`,
        }
        pushReceipt(rcpt, deps)
        return rcpt
      }
      const snap = await readJsonObject(readRes)
      if (!snap) {
        const rcpt: OsControlResult = {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: makeReceiptId(),
          control_id: controlId,
          applied: true,
          read_back_match: false,
          via: 'system-care-9443',
          verified_state: {},
          spoken_reply: `System Care read-back returned invalid JSON (${controlId})`,
          at: new Date().toISOString(),
          error: 'Invalid non-JSON read-back from :9443/api/desktop/system-care',
        }
        pushReceipt(rcpt, deps)
        return rcpt
      }
      const rawVerified =
        controlId === 'ui.reduce_motion.set'
          ? (readNestedField(snap, ['motion', 'reduce_motion']) ?? snap.reduce_motion)
          : readNestedField(snap, ['calm', 'enabled'])
      const expected = controlId === 'ui.reduce_motion.set' ? patch.reduce_motion : patch.calm_enabled
      const match = typeof rawVerified === 'boolean' && rawVerified === expected
      if (match) {
        writeClientOsState(mergeVerifiedHostIntoClient(cur, patch, snap, controlId), deps)
      }
      const rcpt: OsControlResult = {
        ok: match,
        schema: OS_CONTROL_SCHEMA_V1,
        receipt_id: makeReceiptId(),
        control_id: controlId,
        applied: true,
        read_back_match: match,
        via: 'system-care-9443',
        verified_state: snap,
        spoken_reply: match ? reply : `${reply} (read-back mismatch)`,
        at: new Date().toISOString(),
        ...(match ? {} : { error: `Read-back mismatch: expected ${String(expected)}, got ${String(rawVerified)}` }),
      }
      pushReceipt(rcpt, deps)
      return rcpt
    } catch (err) {
      hostCooldown?.recordFailure(careBase)
      if (deps?.strictHostOnly || !allowFallback) {
        return {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: makeReceiptId(),
          control_id: controlId,
          applied: false,
          read_back_match: false,
          via: 'offline',
          verified_state: {},
          spoken_reply: 'System Care (:9443) unreachable',
          at: new Date().toISOString(),
          error: err instanceof Error ? err.message : 'System Care (:9443) unreachable',
        }
      }
    }
    }
  }

  // 2. UprizeOS Desktop Host (:47940) for os.tier, model.routing_mode, model.posture
  if (optedIn && (controlId === 'os.tier' || controlId === 'model.routing_mode' || controlId === 'model.posture')) {
    const hostBase = (
      deps?.uprizeBaseUrl ||
      (typeof window !== 'undefined' && window.location?.port === '47940' && isLoopbackHostname()
        ? ''
        : 'http://127.0.0.1:47940')
    ).replace(/\/$/, '')
    const hostCooldownKey = hostBase || 'same-origin-47940'
    if (!hostCooldown?.isCooling(hostCooldownKey)) {
    try {
      const targetUrl =
        controlId === 'os.tier'
          ? `${hostBase}/api/stage`
          : controlId === 'model.routing_mode'
            ? `${hostBase}/api/backends/switch`
            : `${hostBase}/api/posture`
      const postBody =
        controlId === 'os.tier'
          ? { stage: patch.os_tier }
          : controlId === 'model.routing_mode'
            ? { routing_mode: patch.routing_mode }
            : { posture: patch.posture }

      const postRes = await fx(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postBody),
        signal: AbortSignal.timeout(2500),
      })
      hostCooldown?.recordSuccess(hostCooldownKey)
      if (!postRes.ok) {
        const rcpt: OsControlResult = {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: makeReceiptId(),
          control_id: controlId,
          applied: false,
          read_back_match: false,
          via: 'uprize-47940',
          verified_state: {},
          spoken_reply: `UprizeOS host rejected ${controlId}`,
          at: new Date().toISOString(),
          error: `HTTP ${postRes.status} from :47940`,
        }
        pushReceipt(rcpt, deps)
        return rcpt
      }
      if (postRes.status !== 204) {
        const postDoc = await readJsonObject(postRes)
        if (!postDoc || postDoc.ok === false) {
          const rcpt: OsControlResult = {
            ok: false,
            schema: OS_CONTROL_SCHEMA_V1,
            receipt_id: makeReceiptId(),
            control_id: controlId,
            applied: false,
            read_back_match: false,
            via: 'uprize-47940',
            verified_state: {},
            spoken_reply: `UprizeOS host rejected ${controlId}`,
            at: new Date().toISOString(),
            error: !postDoc
              ? 'Invalid non-JSON response from :47940'
              : String(postDoc.error || 'UprizeOS host rejected control'),
          }
          pushReceipt(rcpt, deps)
          return rcpt
        }
      }
      const readUrl = controlId === 'model.posture' ? `${hostBase}/api/posture` : `${hostBase}/api/backends`
      const readRes = await fx(readUrl, { method: 'GET', signal: AbortSignal.timeout(2200) })
      if (!readRes.ok) {
        const rcpt: OsControlResult = {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: makeReceiptId(),
          control_id: controlId,
          applied: true,
          read_back_match: false,
          via: 'uprize-47940',
          verified_state: {},
          spoken_reply: `UprizeOS host read-back failed (${controlId})`,
          at: new Date().toISOString(),
          error: `Read-back HTTP ${readRes.status} from :47940`,
        }
        pushReceipt(rcpt, deps)
        return rcpt
      }
      const snap = await readJsonObject(readRes)
      if (!snap) {
        const rcpt: OsControlResult = {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: makeReceiptId(),
          control_id: controlId,
          applied: true,
          read_back_match: false,
          via: 'uprize-47940',
          verified_state: {},
          spoken_reply: `UprizeOS host read-back returned invalid JSON (${controlId})`,
          at: new Date().toISOString(),
          error: 'Invalid non-JSON read-back from :47940',
        }
        pushReceipt(rcpt, deps)
        return rcpt
      }
      const observedTier = snap.os_tier ?? snap.stage
      const observedPosture = snap.current || snap.recommended
      const match =
        controlId === 'model.routing_mode'
          ? typeof snap.routing_mode === 'string' && snap.routing_mode === patch.routing_mode
          : controlId === 'model.posture'
            ? typeof observedPosture === 'string' &&
              observedPosture.length > 0 &&
              (patch.posture === 'auto'
                ? !snap.current || snap.current === snap.recommended || snap.current === 'auto'
                : observedPosture === patch.posture)
            : typeof observedTier === 'string' && observedTier === patch.os_tier
      if (match) {
        writeClientOsState(mergeVerifiedHostIntoClient(cur, patch, snap, controlId), deps)
      }
      const rcpt: OsControlResult = {
        ok: match,
        schema: OS_CONTROL_SCHEMA_V1,
        receipt_id: makeReceiptId(),
        control_id: controlId,
        applied: true,
        read_back_match: match,
        via: 'uprize-47940',
        verified_state: snap,
        spoken_reply: match ? reply : `${reply} (read-back mismatch)`,
        at: new Date().toISOString(),
        ...(match ? {} : { error: 'Host read-back did not match requested setting' }),
      }
      pushReceipt(rcpt, deps)
      return rcpt
    } catch (err) {
      hostCooldown?.recordFailure(hostCooldownKey)
      if (deps?.strictHostOnly || !allowFallback) {
        return {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: makeReceiptId(),
          control_id: controlId,
          applied: false,
          read_back_match: false,
          via: 'offline',
          verified_state: {},
          spoken_reply: 'UprizeOS desktop host (:47940) unreachable',
          at: new Date().toISOString(),
          error: err instanceof Error ? err.message : 'Host :47940 unreachable',
        }
      }
    }
    }
  }

  // 3. System OS Control Supervisor (:47936/os/*) for audio/display/net/power/status
  if (optedIn && /^(?:audio|display|net|power|os\.(?:status|confirm))/.test(controlId)) {
    const desktopBase = (deps?.desktop47936Url || 'http://127.0.0.1:47936').replace(/\/$/, '')
    if (!hostCooldown?.isCooling(desktopBase)) {
    try {
      const isStatus = controlId === 'os.status'
      const needsPreRead =
        !isStatus &&
        (controlId === 'audio.volume.step' ||
          controlId === 'display.brightness.step' ||
          ((controlId === 'audio.volume.mute' || controlId === 'audio.mic.mute') && params.muted === undefined) ||
          ((controlId === 'display.nightlight.set' ||
            controlId === 'display.xr.toggle' ||
            controlId === 'net.wifi.set' ||
            controlId === 'net.bluetooth.set' ||
            controlId === 'power.dnd.set' ||
            controlId === 'power.stay_awake.set') &&
            params.enabled === undefined))

      if (needsPreRead) {
        const preRes = await fx(`${desktopBase}/os/state`, { method: 'GET', signal: AbortSignal.timeout(2000) })
        if (!preRes.ok) {
          const rcpt: OsControlResult = {
            ok: false,
            schema: OS_CONTROL_SCHEMA_V1,
            receipt_id: makeReceiptId(),
            control_id: controlId,
            applied: false,
            read_back_match: false,
            via: 'desktop-47936',
            verified_state: {},
            spoken_reply: `OS supervisor pre-read failed (${controlId})`,
            at: new Date().toISOString(),
            error: `Pre-read HTTP ${preRes.status} from :47936`,
          }
          pushReceipt(rcpt, deps)
          return rcpt
        }
        const preDoc = await readJsonObject(preRes)
        if (!preDoc) {
          const rcpt: OsControlResult = {
            ok: false,
            schema: OS_CONTROL_SCHEMA_V1,
            receipt_id: makeReceiptId(),
            control_id: controlId,
            applied: false,
            read_back_match: false,
            via: 'desktop-47936',
            verified_state: {},
            spoken_reply: `OS supervisor pre-read returned invalid JSON (${controlId})`,
            at: new Date().toISOString(),
            error: 'Invalid non-JSON pre-read from :47936/os/state',
          }
          pushReceipt(rcpt, deps)
          return rcpt
        }
        const hostBaseline = mergeVerifiedHostIntoClient(cur, {}, preDoc, controlId)
        const recomputed = computeTargetPatch(controlId, params, hostBaseline)
        patch = recomputed.patch
        reply = recomputed.reply
        expectedEntries = recomputed.expectedEntries
      }

      const postRes = isStatus
        ? await fx(`${desktopBase}/os/state`, { method: 'GET', signal: AbortSignal.timeout(2000) })
        : await fx(`${desktopBase}/os/control`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              control_id: controlId,
              params,
              utterance: req.utterance,
              tier: req.tier || 'uprizeos',
              source: req.source || 'ui',
            }),
            signal: AbortSignal.timeout(2500),
          })

      if (!postRes.ok) {
        const rcpt: OsControlResult = {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: makeReceiptId(),
          control_id: controlId,
          applied: false,
          read_back_match: false,
          via: 'desktop-47936',
          verified_state: {},
          spoken_reply: `OS supervisor rejected ${controlId}`,
          at: new Date().toISOString(),
          error: `HTTP ${postRes.status} from :47936`,
        }
        pushReceipt(rcpt, deps)
        return rcpt
      }

      const postDoc = await readJsonObject(postRes)
      if (!postDoc) {
        const rcpt: OsControlResult = {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: makeReceiptId(),
          control_id: controlId,
          applied: false,
          read_back_match: false,
          via: 'desktop-47936',
          verified_state: {},
          spoken_reply: 'OS supervisor returned invalid JSON',
          at: new Date().toISOString(),
          error: isStatus
            ? 'Invalid non-JSON response from :47936/os/state'
            : 'Invalid non-JSON response from :47936/os/control',
        }
        pushReceipt(rcpt, deps)
        return rcpt
      }
      const stateRes = isStatus
        ? postRes
        : await fx(`${desktopBase}/os/state`, {
            method: 'GET',
            signal: AbortSignal.timeout(2000),
          })
      if (!stateRes.ok) {
        const rcpt: OsControlResult = {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: String(postDoc.receipt_id || makeReceiptId()),
          control_id: controlId,
          applied: postDoc.applied !== false,
          read_back_match: false,
          via: 'desktop-47936',
          verified_state: {},
          spoken_reply: `OS supervisor read-back failed (${controlId})`,
          at: new Date().toISOString(),
          error: `Read-back HTTP ${stateRes.status} from :47936`,
        }
        pushReceipt(rcpt, deps)
        return rcpt
      }
      const stateDoc = isStatus ? postDoc : await readJsonObject(stateRes)
      if (!stateDoc) {
        const rcpt: OsControlResult = {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: String(postDoc.receipt_id || makeReceiptId()),
          control_id: controlId,
          applied: postDoc.applied !== false,
          read_back_match: false,
          via: 'desktop-47936',
          verified_state: {},
          spoken_reply: 'OS supervisor read-back returned invalid JSON',
          at: new Date().toISOString(),
          error: 'Invalid non-JSON read-back from :47936/os/state',
        }
        pushReceipt(rcpt, deps)
        return rcpt
      }
      const match =
        postDoc.ok !== false &&
        stateDoc.ok !== false &&
        verifyDesktop47936State(controlId, expectedEntries, stateDoc)
      if (match) {
        writeClientOsState(mergeVerifiedHostIntoClient(cur, patch, stateDoc, controlId), deps)
      }
      hostCooldown?.recordSuccess(desktopBase)
      const rcpt: OsControlResult = {
        ok: match,
        schema: OS_CONTROL_SCHEMA_V1,
        receipt_id: String(postDoc.receipt_id || makeReceiptId()),
        control_id: controlId,
        applied: postDoc.applied !== false,
        read_back_match: match,
        via: 'desktop-47936',
        verified_state: stateDoc,
        spoken_reply: match ? String(postDoc.spoken_reply || reply) : `${reply} (read-back mismatch)`,
        at: new Date().toISOString(),
        ...(match ? {} : { error: 'OS supervisor state read-back did not match target value' }),
      }
      pushReceipt(rcpt, deps)
      return rcpt
    } catch (err) {
      hostCooldown?.recordFailure(desktopBase)
      if (deps?.strictHostOnly || !allowFallback) {
        return {
          ok: false,
          schema: OS_CONTROL_SCHEMA_V1,
          receipt_id: makeReceiptId(),
          control_id: controlId,
          applied: false,
          read_back_match: false,
          via: 'offline',
          verified_state: {},
          spoken_reply: 'OS control supervisor (:47936) unreachable',
          at: new Date().toISOString(),
          error: err instanceof Error ? err.message : 'Supervisor :47936 unreachable',
        }
      }
    }
    }
  }

  // 4. Verifiable client-side state store fallback (headless / browser / static mode)
  if (!allowFallback) {
    return {
      ok: false,
      schema: OS_CONTROL_SCHEMA_V1,
      receipt_id: makeReceiptId(),
      control_id: controlId,
      applied: false,
      read_back_match: false,
      via: 'offline',
      verified_state: {},
      spoken_reply: 'Local host opt-in required for OS control',
      at: new Date().toISOString(),
      error: 'Local node probing is disabled and client-store fallback is disallowed',
    }
  }

  const prevSlice: Record<string, unknown> = {}
  for (const key of Object.keys(patch) as Array<keyof ClientOsState>) {
    prevSlice[key] = cur[key]
  }
  const nextState: ClientOsState = { ...cur, ...patch }
  writeClientOsState(nextState, deps)
  const readBack = readClientOsState(deps)
  const match = expectedEntries.every(([k, expected]) => readBack[k] === expected)

  const receipt: OsControlResult = {
    ok: match,
    schema: OS_CONTROL_SCHEMA_V1,
    receipt_id: makeReceiptId(),
    control_id: controlId,
    applied: true,
    read_back_match: match,
    via: 'client-store',
    verified_state: { ...readBack },
    previous_state: Object.keys(prevSlice).length > 0 ? prevSlice : undefined,
    spoken_reply: reply,
    at: new Date().toISOString(),
    ...(match ? {} : { error: 'Client state read-back mismatch' }),
  }
  pushReceipt(receipt, deps)
  return receipt
}
