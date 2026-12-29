import test from 'node:test'
import assert from 'node:assert/strict'
import { parseShellCommand, speakReplyWithFallback } from '@/components/uprize/voice-command-engine'
import {
  applyOsControlWithReadBack,
  readClientOsState,
  resetClientOsControlState,
} from '@/lib/os-control'

class MemoryStorage {
  private map = new Map<string, string>()
  getItem(k: string) { return this.map.get(k) ?? null }
  setItem(k: string, v: string) { this.map.set(k, v) }
  removeItem(k: string) { this.map.delete(k) }
}

test('parseShellCommand deterministically routes OS control, Action Bar, context, OS tier, and model switches', () => {
  assert.deepEqual(parseShellCommand('set volume 75'), {
    kind: 'os_control',
    controlId: 'audio.volume.set',
    params: { level: 75 },
    label: 'Volume 75%',
  })
  assert.deepEqual(parseShellCommand('set brightness 40'), {
    kind: 'os_control',
    controlId: 'display.brightness.set',
    params: { level: 40 },
    label: 'Brightness 40%',
  })
  assert.deepEqual(parseShellCommand('turn calm mode on'), {
    kind: 'os_control',
    controlId: 'power.calm.set',
    params: { enabled: true },
    label: 'Calm Mode ON',
  })
  assert.deepEqual(parseShellCommand('switch to fairies'), { kind: 'os_tier', tier: 'fairies' })
  assert.deepEqual(parseShellCommand('switch lane to enterprise'), {
    kind: 'action_bar',
    op: 'select_lane',
    lane: 'enterprise',
  })
  assert.deepEqual(parseShellCommand('pin context'), { kind: 'context_op', op: 'pin' })
  assert.deepEqual(parseShellCommand('clear context'), { kind: 'context_op', op: 'clear' })
  assert.deepEqual(parseShellCommand('local only mode'), {
    kind: 'model_switch',
    routingMode: 'local_only',
  })
  assert.deepEqual(parseShellCommand('open proton'), {
    kind: 'open_app',
    appId: 'proton',
    label: 'Proton Sovereign Suite',
  })
  assert.deepEqual(parseShellCommand('open workos'), {
    kind: 'open_app',
    appId: 'workos',
    label: 'Enterprise Identity & Trust',
  })
  assert.equal(parseShellCommand('Build me a Q4 revenue tracker').kind, 'generate_ui')
})

test('applyOsControlWithReadBack verifies real state read-back, detects mismatches, blocks firewall disable, and supports undo', async () => {
  const store = new MemoryStorage()
  resetClientOsControlState({ storage: store })

  // 1. Client-store apply + read-back + undo
  const volRes = await applyOsControlWithReadBack(
    { control_id: 'audio.volume.set', params: { level: 42 }, source: 'voice' },
    { optInOverride: false, storage: store },
  )
  assert.equal(volRes.ok, true)
  assert.equal(volRes.read_back_match, true)
  assert.equal(volRes.via, 'client-store')
  assert.equal(readClientOsState({ storage: store }).audio_volume, 42)

  const undoRes = await applyOsControlWithReadBack(
    { control_id: 'os.undo', source: 'voice' },
    { optInOverride: false, storage: store },
  )
  assert.equal(undoRes.ok, true)
  assert.equal(undoRes.read_back_match, true)
  assert.equal(readClientOsState({ storage: store }).audio_volume, 65)

  // 2. Policy block on firewall_disable
  const blocked = await applyOsControlWithReadBack(
    { control_id: 'firewall_disable', source: 'voice' },
    { optInOverride: false, storage: store },
  )
  assert.equal(blocked.ok, false)
  assert.equal(blocked.via, 'policy-blocked')

  // 3. Host :47936 read-back match & mismatch detection
  const mockHostMatch: typeof fetch = async (input, init) => {
    const url = String(input)
    if (url.endsWith('/os/control') && init?.method === 'POST') {
      return new Response(JSON.stringify({ ok: true, applied: true, receipt_id: 'r_host_1' }), { status: 200 })
    }
    return new Response(JSON.stringify({ audio_volume: 88 }), { status: 200 })
  }
  const hostOk = await applyOsControlWithReadBack(
    { control_id: 'audio.volume.set', params: { level: 88 }, source: 'voice' },
    { optInOverride: true, strictHostOnly: true, fetchImpl: mockHostMatch, storage: store },
  )
  assert.equal(hostOk.ok, true)
  assert.equal(hostOk.via, 'desktop-47936')
  assert.equal(hostOk.read_back_match, true)

  const mockHostMismatch: typeof fetch = async (input, init) => {
    const url = String(input)
    if (url.endsWith('/os/control') && init?.method === 'POST') {
      return new Response(JSON.stringify({ ok: true, applied: true, receipt_id: 'r_host_2' }), { status: 200 })
    }
    return new Response(JSON.stringify({ audio_volume: 15 }), { status: 200 })
  }
  const hostBad = await applyOsControlWithReadBack(
    { control_id: 'audio.volume.set', params: { level: 88 }, source: 'voice' },
    { optInOverride: true, strictHostOnly: true, fetchImpl: mockHostMismatch, storage: store },
  )
  assert.equal(hostBad.ok, false)
  assert.equal(hostBad.read_back_match, false)
})

test('speakReplyWithFallback delegates to AitherVoice /api/voice/synthesize when Web Speech is absent', async () => {
  let calledUrl = ''
  const fx: typeof fetch = async (input) => {
    calledUrl = String(input)
    return new Response(
      JSON.stringify({ success: true, audio_base64: 'UklGRg==', format: 'wav', voice: 'chatterbox:vera' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }
  const res = await speakReplyWithFallback('Volume set to 50%', true, {
    voiceApiBase: 'http://127.0.0.1:8084',
    fetchImpl: fx,
  })
  assert.equal(calledUrl, 'http://127.0.0.1:8084/api/voice/synthesize')
  assert.equal(res.spoken, true)
  assert.equal(res.engine, 'aither-voice')
})
