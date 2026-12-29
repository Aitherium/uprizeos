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
  assert.deepEqual(parseShellCommand('set calm mode on'), {
    kind: 'os_control',
    controlId: 'power.calm.set',
    params: { enabled: true },
    label: 'Calm Mode ON',
  })
  assert.deepEqual(parseShellCommand('set calm mode off'), {
    kind: 'os_control',
    controlId: 'power.calm.set',
    params: { enabled: false },
    label: 'Calm Mode OFF',
  })
  assert.deepEqual(parseShellCommand('set dnd on'), {
    kind: 'os_control',
    controlId: 'power.dnd.set',
    params: { enabled: true },
    label: 'DND ON',
  })
  assert.deepEqual(parseShellCommand('set night light on'), {
    kind: 'os_control',
    controlId: 'display.nightlight.set',
    params: { enabled: true },
    label: 'Night Light',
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

  // R4-1: specific "show <surface>" commands must never be hijacked as focus_agent
  assert.deepEqual(parseShellCommand('show context'), { kind: 'context_op', op: 'status' })
  assert.deepEqual(parseShellCommand('show proton'), {
    kind: 'open_app',
    appId: 'proton',
    label: 'Proton Sovereign Suite',
  })
  assert.deepEqual(parseShellCommand('show workos'), {
    kind: 'open_app',
    appId: 'workos',
    label: 'Enterprise Identity & Trust',
  })
  assert.deepEqual(parseShellCommand('show salescompel'), {
    kind: 'open_app',
    appId: 'salescompel',
    label: 'SalesCompel',
  })
  assert.deepEqual(parseShellCommand('show copilot'), {
    kind: 'toggle_overlay',
    overlay: 'copilot',
    force: true,
  })
  assert.deepEqual(parseShellCommand('show rolodex'), {
    kind: 'toggle_overlay',
    overlay: 'rolodex',
    force: true,
  })
  assert.deepEqual(parseShellCommand('show radial'), {
    kind: 'toggle_overlay',
    overlay: 'radial',
    force: true,
  })
  assert.deepEqual(parseShellCommand('show help'), {
    kind: 'toggle_overlay',
    overlay: 'onboarding',
    tab: 'tour',
    force: true,
  })
  assert.deepEqual(parseShellCommand('show atlas'), { kind: 'focus_agent', agent: 'atlas' })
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

test('os.tier, model.posture, HTTP 500 fail-closed, and .step pre-read + client-store sync', async () => {
  const store = new MemoryStorage()
  resetClientOsControlState({ storage: store })

  // 1. Auditor Violation 1: os.tier mismatch must fail read_back_match
  const tierMismatch = await applyOsControlWithReadBack(
    { control_id: 'os.tier', params: { tier: 'fairies' } },
    {
      optInOverride: true,
      allowClientStoreFallback: false,
      storage: store,
      fetchImpl: async (url) =>
        String(url).includes('/api/stage')
          ? new Response(JSON.stringify({ ok: true }), { status: 200 })
          : new Response(JSON.stringify({ ok: true, os_tier: 'hearth' }), { status: 200 }),
    },
  )
  assert.equal(tierMismatch.ok, false)
  assert.equal(tierMismatch.read_back_match, false)

  const tierMatch = await applyOsControlWithReadBack(
    { control_id: 'os.tier', params: { tier: 'fairies' } },
    {
      optInOverride: true,
      allowClientStoreFallback: false,
      storage: store,
      fetchImpl: async (url) =>
        String(url).includes('/api/stage')
          ? new Response(JSON.stringify({ ok: true }), { status: 200 })
          : new Response(JSON.stringify({ ok: true, os_tier: 'fairies' }), { status: 200 }),
    },
  )
  assert.equal(tierMatch.ok, true)
  assert.equal(tierMatch.read_back_match, true)
  assert.equal(readClientOsState({ storage: store }).os_tier, 'fairies')

  // 2. model.posture: 'auto' must fail when /api/posture lacks current/recommended
  const postureMissing = await applyOsControlWithReadBack(
    { control_id: 'model.posture', params: { posture: 'auto' } },
    {
      optInOverride: true,
      storage: store,
      fetchImpl: async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    },
  )
  assert.equal(postureMissing.ok, false)
  assert.equal(postureMissing.read_back_match, false)

  // 3. Auditor Violation 2: HTTP 500 on :47936, :9443, :47940 must fail closed even without strictHostOnly
  for (const ctrl of [
    { control_id: 'audio.volume.set', params: { level: 33 } },
    { control_id: 'ui.reduce_motion.set', params: { enabled: true } },
    { control_id: 'os.tier', params: { tier: 'aitheros' } },
  ]) {
    const errRes = await applyOsControlWithReadBack(ctrl, {
      optInOverride: true,
      storage: store,
      fetchImpl: async () => new Response(JSON.stringify({ error: 'fault' }), { status: 500 }),
    })
    assert.equal(errRes.ok, false)
    assert.equal(errRes.read_back_match, false)
    assert.notEqual(errRes.via, 'client-store')
  }

  // 4. R4-6: audio.volume.step pre-reads host state (30 -> 40) and syncs client-store
  let hostVol = 30
  const stepRes = await applyOsControlWithReadBack(
    { control_id: 'audio.volume.step', params: { delta: 10 }, source: 'voice' },
    {
      optInOverride: true,
      storage: store,
      fetchImpl: async (url, init) => {
        if (String(url).endsWith('/os/control') && init?.method === 'POST') {
          hostVol += 10
          return new Response(JSON.stringify({ ok: true, applied: true, receipt_id: 'r_step' }), { status: 200 })
        }
        return new Response(JSON.stringify({ audio_volume: hostVol }), { status: 200 })
      },
    },
  )
  assert.equal(stepRes.ok, true)
  assert.equal(stepRes.read_back_match, true)
  assert.equal(stepRes.via, 'desktop-47936')
  assert.equal(readClientOsState({ storage: store }).audio_volume, 40)

  // 5. R4-4 & R4-6: HTML-200 / non-JSON on os.status, net.mesh.status, and nested display.theme / power.locked
  for (const statusCid of ['os.status', 'net.mesh.status']) {
    const html200 = await applyOsControlWithReadBack(
      { control_id: statusCid, source: 'voice' },
      {
        optInOverride: true,
        storage: store,
        fetchImpl: async () =>
          new Response('<html><body>502 Bad Gateway</body></html>', {
            status: 200,
            headers: { 'content-type': 'text/html' },
          }),
      },
    )
    assert.equal(html200.ok, false)
    assert.equal(html200.read_back_match, false)
    assert.equal(html200.via, 'desktop-47936')
  }

  const arrayJson = await applyOsControlWithReadBack(
    { control_id: 'audio.volume.set', params: { level: 55 }, source: 'voice' },
    {
      optInOverride: true,
      storage: store,
      fetchImpl: async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }),
    },
  )
  assert.equal(arrayJson.ok, false)
  assert.equal(arrayJson.read_back_match, false)
  assert.equal(arrayJson.via, 'desktop-47936')

  const nestedTheme = await applyOsControlWithReadBack(
    { control_id: 'display.theme.set', params: { theme: 'light' }, source: 'voice' },
    {
      optInOverride: true,
      storage: store,
      fetchImpl: async (url, init) => {
        if (String(url).endsWith('/os/control') && init?.method === 'POST') {
          return new Response(JSON.stringify({ ok: true, applied: true, receipt_id: 'r_theme' }), { status: 200 })
        }
        return new Response(JSON.stringify({ display: { theme: 'light' } }), { status: 200 })
      },
    },
  )
  assert.equal(nestedTheme.ok, true)
  assert.equal(nestedTheme.read_back_match, true)
  assert.equal(readClientOsState({ storage: store }).theme, 'light')

  const nestedLock = await applyOsControlWithReadBack(
    { control_id: 'power.lock', source: 'voice' },
    {
      optInOverride: true,
      storage: store,
      fetchImpl: async (url, init) => {
        if (String(url).endsWith('/os/control') && init?.method === 'POST') {
          return new Response(JSON.stringify({ ok: true, applied: true, receipt_id: 'r_lock' }), { status: 200 })
        }
        return new Response(JSON.stringify({ power: { locked: true } }), { status: 200 })
      },
    },
  )
  assert.equal(nestedLock.ok, true)
  assert.equal(nestedLock.read_back_match, true)
})
