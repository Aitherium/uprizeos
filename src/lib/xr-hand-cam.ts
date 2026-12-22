'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS WEBCAM & PHONE-CAM HAND GESTURE ENGINE (Tier A — Zero-Install)

   Exact algorithmic parity with `awxr.camera.HandGestureStateMachine`:
     • Casiez One-Euro adaptive low-pass filter (zero jitter at rest, low lag)
     • Scale-invariant pinch hysteresis normalized by palm width dist(5, 17)
     • 90ms Vision-Pro Pinch-Freeze so finger closure never drifts off target
     • Bottom-15% rest-zone clutch guard (zero gorilla-arm / lap misfires)
     • Relative velocity-curved air-mouse pointer, pinch click/dblclick/drag,
       middle-pinch right-click, peace-sign scroll, open-palm WS/Max/Min flicks,
       two-hand pinch-spread window resize, ring-pinch $1 Air-Rune casting,
       fist-hold directional Air-Stratagems, and shaka voice push-to-talk.
   ═══════════════════════════════════════════════════════════════════════════ */

import type { Pt2, XrArrowDir } from './xr-gestures'

export interface HandLandmark3 {
  x: number
  y: number
  z?: number
}

export type HandCamEvent =
  | { kind: 'pointer.rel'; dx: number; dy: number }
  | { kind: 'pointer.click' }
  | { kind: 'pointer.dblclick' }
  | { kind: 'pointer.rclick' }
  | { kind: 'pointer.down' }
  | { kind: 'pointer.up' }
  | { kind: 'pointer.scroll'; dx: number; dy: number }
  | { kind: 'workspace.next' }
  | { kind: 'workspace.prev' }
  | { kind: 'window.maximize' }
  | { kind: 'window.minimize' }
  | { kind: 'window.resize_begin' }
  | { kind: 'window.resize_update'; scale: number }
  | { kind: 'window.resize_end' }
  | { kind: 'rune.stroke'; points: Pt2[] }
  | { kind: 'stratagem.dir'; dir: XrArrowDir }
  | { kind: 'voice.dictate' }

export interface HandCamFrameResult {
  pose: string
  clutchActive: boolean
  pinchFrozen: boolean
  handsDetected: number
  runePoints: number
  events: HandCamEvent[]
}

export interface HandCamConfig {
  mirrorX: boolean
  restZoneY: number
  pinchPreRatio: number
  pinchDownRatio: number
  pinchUpRatio: number
  pinchFreezeS: number
  tapMaxS: number
  dblClickWindowS: number
  rClickCooldownS: number
  pointerScalePx: number
  pointerDeadzone: number
  scrollGain: number
  flickSpeedPwS: number
  flickCooldownS: number
  fistHoldS: number
  fistFlickPw: number
  stratagemCooldownS: number
  shakaHoldS: number
  shakaCooldownS: number
  minCutoff: number
  beta: number
}

export const DEFAULT_HAND_CAM_CONFIG: HandCamConfig = {
  mirrorX: true,
  restZoneY: 0.85,
  pinchPreRatio: 0.55,
  pinchDownRatio: 0.36,
  pinchUpRatio: 0.48,
  pinchFreezeS: 0.09,
  tapMaxS: 0.28,
  dblClickWindowS: 0.32,
  rClickCooldownS: 0.45,
  pointerScalePx: 1600,
  pointerDeadzone: 0.0018,
  scrollGain: 42,
  flickSpeedPwS: 1.6,
  flickCooldownS: 0.55,
  fistHoldS: 0.3,
  fistFlickPw: 0.85,
  stratagemCooldownS: 0.38,
  shakaHoldS: 0.22,
  shakaCooldownS: 1.4,
  minCutoff: 1.0,
  beta: 0.04,
}

// MediaPipe 21-landmark indices
const WRIST = 0
const THUMB_TIP = 4
const INDEX_MCP = 5
const INDEX_PIP = 6
const INDEX_TIP = 8
const MIDDLE_MCP = 9
const MIDDLE_PIP = 10
const MIDDLE_TIP = 12
const RING_PIP = 14
const RING_TIP = 16
const PINKY_MCP = 17
const PINKY_PIP = 18
const PINKY_TIP = 20

/** MediaPipe hand skeleton edge pairs for neon cyan HUD wireframe overlay. */
export const HAND_SKELETON_EDGES: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
]

function dist2(a: readonly [number, number], b: readonly [number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

function alpha(cutoff: number, dt: number): number {
  const tau = 1 / (2 * Math.PI * Math.max(1e-4, cutoff))
  return 1 / (1 + tau / Math.max(1e-4, dt))
}

export class OneEuroFilter1D {
  private xPrev: number | null = null
  private dxPrev = 0
  private tPrev: number | null = null

  constructor(
    private readonly minCutoff = 1.0,
    private readonly beta = 0.04,
    private readonly dCutoff = 1.0,
  ) {}

  reset(): void {
    this.xPrev = null
    this.dxPrev = 0
    this.tPrev = null
  }

  filter(x: number, t: number): number {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = x
      this.dxPrev = 0
      this.tPrev = t
      return x
    }
    const dt = Math.max(1e-4, t - this.tPrev)
    const dx = (x - this.xPrev) / dt
    const aD = alpha(this.dCutoff, dt)
    const dxHat = aD * dx + (1 - aD) * this.dxPrev
    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat)
    const aX = alpha(cutoff, dt)
    const xHat = aX * x + (1 - aX) * this.xPrev
    this.xPrev = xHat
    this.dxPrev = dxHat
    this.tPrev = t
    return xHat
  }
}

class OneEuroPoint2D {
  private readonly fx: OneEuroFilter1D
  private readonly fy: OneEuroFilter1D

  constructor(minCutoff = 1.0, beta = 0.04) {
    this.fx = new OneEuroFilter1D(minCutoff, beta)
    this.fy = new OneEuroFilter1D(minCutoff, beta)
  }

  reset(): void {
    this.fx.reset()
    this.fy.reset()
  }

  filter(x: number, y: number, t: number): [number, number] {
    return [this.fx.filter(x, t), this.fy.filter(y, t)]
  }
}

function normalizeHand(raw: readonly HandLandmark3[], mirrorX: boolean): [number, number][] | null {
  if (!raw || raw.length < 21) return null
  const out: [number, number][] = []
  for (let i = 0; i < 21; i++) {
    const pt = raw[i]
    out.push([mirrorX ? 1 - pt.x : pt.x, pt.y])
  }
  return out
}

function palmWidth(lms: readonly [number, number][]): number {
  return Math.max(1e-4, dist2(lms[INDEX_MCP], lms[PINKY_MCP]))
}

function fingerExtended(lms: readonly [number, number][], tip: number, pip: number): boolean {
  const wrist = lms[WRIST]
  return dist2(wrist, lms[tip]) / Math.max(1e-4, dist2(wrist, lms[pip])) > 1.12
}

function fingerCurled(lms: readonly [number, number][], tip: number, pip: number): boolean {
  const wrist = lms[WRIST]
  return dist2(wrist, lms[tip]) / Math.max(1e-4, dist2(wrist, lms[pip])) < 0.96
}

function pinchRatio(lms: readonly [number, number][], tipIdx: number): number {
  return dist2(lms[THUMB_TIP], lms[tipIdx]) / palmWidth(lms)
}

export class HandCamGestureEngine {
  private readonly cfg: HandCamConfig
  private readonly indexFlt: OneEuroPoint2D
  private readonly palmFlt: OneEuroPoint2D
  private readonly scrollFlt: OneEuroPoint2D

  private prevIdx: [number, number] | null = null
  private prevPalm: [number, number] | null = null
  private prevPalmT = 0
  private prevScroll: [number, number] | null = null

  private pinchActive = false
  private pinchDownAt = 0
  private pinchDragging = false
  private pinchFreezeUntil = 0
  private lastClickAt = 0

  private rclickPinchActive = false
  private lastRclickAt = 0

  private runeClutchActive = false
  private runePts: Pt2[] = []

  private fistStartedAt: number | null = null
  private fistAnchor: [number, number] | null = null
  private lastStratAt = 0

  private lastFlickAt = 0
  private shakaStartedAt: number | null = null
  private lastShakaAt = 0

  private twoHandResizeStart: number | null = null

  constructor(partial?: Partial<HandCamConfig>) {
    this.cfg = { ...DEFAULT_HAND_CAM_CONFIG, ...(partial ?? {}) }
    this.indexFlt = new OneEuroPoint2D(this.cfg.minCutoff, this.cfg.beta)
    this.palmFlt = new OneEuroPoint2D(this.cfg.minCutoff, this.cfg.beta)
    this.scrollFlt = new OneEuroPoint2D(this.cfg.minCutoff, this.cfg.beta)
  }

  reset(): void {
    this.indexFlt.reset()
    this.palmFlt.reset()
    this.scrollFlt.reset()
    this.prevIdx = null
    this.prevPalm = null
    this.prevPalmT = 0
    this.prevScroll = null
    this.pinchActive = false
    this.pinchDragging = false
    this.rclickPinchActive = false
    this.runeClutchActive = false
    this.runePts = []
    this.fistStartedAt = null
    this.fistAnchor = null
    this.shakaStartedAt = null
    this.twoHandResizeStart = null
  }

  private finishResize(events: HandCamEvent[]): void {
    if (this.twoHandResizeStart !== null) {
      this.twoHandResizeStart = null
      events.push({ kind: 'window.resize_end' })
    }
  }

  processFrame(hands: readonly (readonly HandLandmark3[])[], nowSec?: number): HandCamFrameResult {
    const ts = nowSec ?? performance.now() / 1000
    const norm: [number, number][][] = []
    for (const h of hands ?? []) {
      const parsed = normalizeHand(h, this.cfg.mirrorX)
      if (parsed) norm.push(parsed)
    }

    const events: HandCamEvent[] = []
    if (norm.length === 0) {
      if (this.pinchDragging) events.push({ kind: 'pointer.up' })
      this.finishResize(events)
      this.reset()
      return { pose: 'none', clutchActive: false, pinchFrozen: false, handsDetected: 0, runePoints: 0, events }
    }

    // Two-hand pinch spread -> window resize
    if (norm.length >= 2) {
      const r0 = pinchRatio(norm[0], INDEX_TIP)
      const r1 = pinchRatio(norm[1], INDEX_TIP)
      if (r0 < this.cfg.pinchDownRatio && r1 < this.cfg.pinchDownRatio) {
        const span = Math.max(1e-4, dist2(norm[0][INDEX_TIP], norm[1][INDEX_TIP]))
        if (this.twoHandResizeStart === null) {
          this.twoHandResizeStart = span
          events.push({ kind: 'window.resize_begin' })
        } else {
          const scale = Math.max(0.35, Math.min(3.0, span / this.twoHandResizeStart))
          events.push({ kind: 'window.resize_update', scale: Math.round(scale * 1000) / 1000 })
        }
        return {
          pose: 'two_hand_resize',
          clutchActive: true,
          pinchFrozen: false,
          handsDetected: norm.length,
          runePoints: 0,
          events,
        }
      }
    }
    this.finishResize(events)

    const lms = norm[0]
    const pw = palmWidth(lms)
    const [palmX, palmY] = this.palmFlt.filter(lms[MIDDLE_MCP][0], lms[MIDDLE_MCP][1], ts)

    if (palmY > this.cfg.restZoneY) {
      if (this.pinchDragging) events.push({ kind: 'pointer.up' })
      this.reset()
      return {
        pose: 'resting',
        clutchActive: false,
        pinchFrozen: false,
        handsDetected: norm.length,
        runePoints: 0,
        events,
      }
    }

    const [idxX, idxY] = this.indexFlt.filter(lms[INDEX_TIP][0], lms[INDEX_TIP][1], ts)
    const extIndex = fingerExtended(lms, INDEX_TIP, INDEX_PIP)
    const extMiddle = fingerExtended(lms, MIDDLE_TIP, MIDDLE_PIP)
    const extRing = fingerExtended(lms, RING_TIP, RING_PIP)
    const extPinky = fingerExtended(lms, PINKY_TIP, PINKY_PIP)

    const curlIndex = fingerCurled(lms, INDEX_TIP, INDEX_PIP)
    const curlMiddle = fingerCurled(lms, MIDDLE_TIP, MIDDLE_PIP)
    const curlRing = fingerCurled(lms, RING_TIP, RING_PIP)
    const curlPinky = fingerCurled(lms, PINKY_TIP, PINKY_PIP)

    const rIndex = pinchRatio(lms, INDEX_TIP)
    const rMiddle = pinchRatio(lms, MIDDLE_TIP)
    const rRing = pinchRatio(lms, RING_TIP)
    const rPinky = pinchRatio(lms, PINKY_TIP)

    // 1) Ring-thumb pinch ("Rune Clutch") -> draw $1 Air-Rune
    if (this.runeClutchActive) {
      if (rRing > this.cfg.pinchUpRatio) {
        this.runeClutchActive = false
        const pts = this.runePts
        this.runePts = []
        if (pts.length >= 6) events.push({ kind: 'rune.stroke', points: pts })
        return {
          pose: 'rune_release',
          clutchActive: true,
          pinchFrozen: false,
          handsDetected: norm.length,
          runePoints: 0,
          events,
        }
      }
      const px = Math.round(idxX * 25000) / 100
      const py = Math.round(idxY * 25000) / 100
      const last = this.runePts[this.runePts.length - 1]
      if (!last || Math.hypot(px - last[0], py - last[1]) >= 4.0) {
        this.runePts.push([px, py])
      }
      return {
        pose: 'rune_draw',
        clutchActive: true,
        pinchFrozen: false,
        handsDetected: norm.length,
        runePoints: this.runePts.length,
        events,
      }
    }
    if (rRing < this.cfg.pinchDownRatio && extIndex && !this.pinchActive) {
      this.runeClutchActive = true
      this.runePts = [[Math.round(idxX * 25000) / 100, Math.round(idxY * 25000) / 100]]
      this.prevIdx = null
      return {
        pose: 'rune_draw',
        clutchActive: true,
        pinchFrozen: false,
        handsDetected: norm.length,
        runePoints: 1,
        events,
      }
    }

    // 2) Fist hold + directional flick -> 4-bank Stratagems
    const isFist = curlIndex && curlMiddle && curlRing && curlPinky
    if (isFist) {
      this.prevIdx = null
      this.prevScroll = null
      const rawPalmX = lms[MIDDLE_MCP][0]
      const rawPalmY = lms[MIDDLE_MCP][1]
      if (this.fistStartedAt === null) {
        this.fistStartedAt = ts
        this.fistAnchor = [rawPalmX, rawPalmY]
      } else if (
        this.fistAnchor !== null &&
        ts - this.fistStartedAt >= this.cfg.fistHoldS &&
        ts - this.lastStratAt >= this.cfg.stratagemCooldownS
      ) {
        const dx = rawPalmX - this.fistAnchor[0]
        const dy = rawPalmY - this.fistAnchor[1]
        if (Math.hypot(dx, dy) / pw >= this.cfg.fistFlickPw) {
          const dir: XrArrowDir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U'
          events.push({ kind: 'stratagem.dir', dir })
          this.lastStratAt = ts
          this.fistAnchor = [rawPalmX, rawPalmY]
        }
      }
      return {
        pose: 'fist_stratagem',
        clutchActive: true,
        pinchFrozen: false,
        handsDetected: norm.length,
        runePoints: 0,
        events,
      }
    }
    this.fistStartedAt = null
    this.fistAnchor = null

    // 3) Shaka / Thumb-Pinky -> Aither Voice Dictate
    const isShaka = (extPinky || rPinky < this.cfg.pinchDownRatio) && curlIndex && curlMiddle && curlRing
    if (isShaka) {
      this.prevIdx = null
      this.prevScroll = null
      if (this.shakaStartedAt === null) {
        this.shakaStartedAt = ts
      } else if (
        ts - this.shakaStartedAt >= this.cfg.shakaHoldS &&
        ts - this.lastShakaAt >= this.cfg.shakaCooldownS
      ) {
        events.push({ kind: 'voice.dictate' })
        this.lastShakaAt = ts
      }
      return {
        pose: 'shaka_voice',
        clutchActive: true,
        pinchFrozen: false,
        handsDetected: norm.length,
        runePoints: 0,
        events,
      }
    }
    this.shakaStartedAt = null

    // 4) Peace sign -> smooth scroll
    const isPeace =
      extIndex &&
      extMiddle &&
      curlRing &&
      curlPinky &&
      rIndex > this.cfg.pinchUpRatio &&
      rMiddle > this.cfg.pinchUpRatio
    if (isPeace) {
      const [sx, sy] = this.scrollFlt.filter(
        0.5 * (lms[INDEX_TIP][0] + lms[MIDDLE_TIP][0]),
        0.5 * (lms[INDEX_TIP][1] + lms[MIDDLE_TIP][1]),
        ts,
      )
      if (this.prevScroll) {
        const sdx = (sx - this.prevScroll[0]) * this.cfg.scrollGain
        const sdy = (sy - this.prevScroll[1]) * this.cfg.scrollGain
        if (Math.hypot(sdx, sdy) >= 0.35) {
          events.push({
            kind: 'pointer.scroll',
            dx: Math.round(-sdx * 1000) / 1000,
            dy: Math.round(-sdy * 1000) / 1000,
          })
        }
      }
      this.prevScroll = [sx, sy]
      this.prevIdx = null
      return {
        pose: 'peace_scroll',
        clutchActive: true,
        pinchFrozen: false,
        handsDetected: norm.length,
        runePoints: 0,
        events,
      }
    }
    this.prevScroll = null

    // 5) Open palm + flick -> workspace / maximize / minimize
    const isOpenPalm =
      extIndex &&
      extMiddle &&
      extRing &&
      extPinky &&
      rIndex > this.cfg.pinchUpRatio &&
      rMiddle > this.cfg.pinchUpRatio
    if (isOpenPalm) {
      if (this.prevPalm && ts - this.prevPalmT > 1e-4 && ts - this.lastFlickAt >= this.cfg.flickCooldownS) {
        const dt = ts - this.prevPalmT
        const vx = (palmX - this.prevPalm[0]) / dt
        const vy = (palmY - this.prevPalm[1]) / dt
        if (Math.hypot(vx, vy) / pw >= this.cfg.flickSpeedPwS) {
          if (Math.abs(vx) >= Math.abs(vy)) {
            events.push({ kind: vx > 0 ? 'workspace.next' : 'workspace.prev' })
          } else {
            events.push({ kind: vy > 0 ? 'window.minimize' : 'window.maximize' })
          }
          this.lastFlickAt = ts
          this.prevIdx = null
        }
      }
      this.prevPalm = [palmX, palmY]
      this.prevPalmT = ts
      if (events.length > 0) {
        return {
          pose: 'palm_flick',
          clutchActive: true,
          pinchFrozen: false,
          handsDetected: norm.length,
          runePoints: 0,
          events,
        }
      }
    } else {
      this.prevPalm = [palmX, palmY]
      this.prevPalmT = ts
    }

    // 6) Middle-thumb pinch -> right-click
    if (!this.rclickPinchActive && rMiddle < this.cfg.pinchDownRatio) {
      this.rclickPinchActive = true
      if (ts - this.lastRclickAt >= this.cfg.rClickCooldownS) {
        events.push({ kind: 'pointer.rclick' })
        this.lastRclickAt = ts
      }
    } else if (this.rclickPinchActive && rMiddle > this.cfg.pinchUpRatio) {
      this.rclickPinchActive = false
    }

    // 7) Index-thumb pinch with Vision-Pro 90ms Pinch-Freeze
    if (!this.pinchActive && rIndex < this.cfg.pinchPreRatio) {
      this.pinchFreezeUntil = Math.max(this.pinchFreezeUntil, ts + this.cfg.pinchFreezeS)
    }

    if (!this.pinchActive && rIndex < this.cfg.pinchDownRatio) {
      this.pinchActive = true
      this.pinchDownAt = ts
      this.pinchDragging = false
    } else if (this.pinchActive && rIndex > this.cfg.pinchUpRatio) {
      const held = ts - this.pinchDownAt
      this.pinchActive = false
      if (this.pinchDragging) {
        this.pinchDragging = false
        events.push({ kind: 'pointer.up' })
      } else if (held <= this.cfg.tapMaxS) {
        if (ts - this.lastClickAt <= this.cfg.dblClickWindowS) {
          this.lastClickAt = 0
          events.push({ kind: 'pointer.dblclick' })
        } else {
          this.lastClickAt = ts
          events.push({ kind: 'pointer.click' })
        }
      }
    } else if (this.pinchActive && !this.pinchDragging && ts - this.pinchDownAt >= this.cfg.tapMaxS) {
      this.pinchDragging = true
      events.push({ kind: 'pointer.down' })
    }

    // 8) Relative velocity-curved air-mouse pointer (suppressed during Pinch-Freeze)
    const pinchFrozen = !this.pinchDragging && ts < this.pinchFreezeUntil
    if (this.prevIdx && !pinchFrozen) {
      const rdx = idxX - this.prevIdx[0]
      const rdy = idxY - this.prevIdx[1]
      const mag = Math.hypot(rdx, rdy)
      if (mag >= this.cfg.pointerDeadzone) {
        const accel = 1 + Math.min(1.8, mag * 14)
        const pxDx = Math.round(rdx * this.cfg.pointerScalePx * accel * 100) / 100
        const pxDy = Math.round(rdy * this.cfg.pointerScalePx * accel * 100) / 100
        if (Math.abs(pxDx) >= 0.4 || Math.abs(pxDy) >= 0.4) {
          events.push({ kind: 'pointer.rel', dx: pxDx, dy: pxDy })
        }
      }
    }
    this.prevIdx = [idxX, idxY]

    const pose = this.pinchDragging
      ? 'pinch_drag'
      : this.pinchActive
        ? 'pinch'
        : this.rclickPinchActive
          ? 'rclick'
          : 'point'
    return {
      pose,
      clutchActive: true,
      pinchFrozen,
      handsDetected: norm.length,
      runePoints: 0,
      events,
    }
  }
}

export const MEDIAPIPE_VISION_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs'
export const MEDIAPIPE_WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
export const MEDIAPIPE_HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

export interface MediaPipeHandLandmarker {
  detectForVideo(
    video: HTMLVideoElement,
    timestampMs: number,
  ): { landmarks?: HandLandmark3[][] }
  close?(): void
}

/**
 * Lazy-load MediaPipe HandLandmarker in the browser strictly on opt-in Hand Cam start.
 * Keeps UprizeOS bundle size unchanged and runs 100% client-side (zero frames sent off-box).
 */
export async function loadBrowserHandLandmarker(): Promise<MediaPipeHandLandmarker> {
  const dynImport = new Function('u', 'return import(u)') as (u: string) => Promise<{
    FilesetResolver: { forVisionTasks(wasmRoot: string): Promise<unknown> }
    HandLandmarker: {
      createFromOptions(
        vision: unknown,
        opts: Record<string, unknown>,
      ): Promise<MediaPipeHandLandmarker>
    }
  }>
  const mod = await dynImport(MEDIAPIPE_VISION_CDN)
  const vision = await mod.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN)
  try {
    return await mod.HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MEDIAPIPE_HAND_MODEL_URL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.55,
      minHandPresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
    })
  } catch {
    return await mod.HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MEDIAPIPE_HAND_MODEL_URL, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.55,
      minHandPresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
    })
  }
}
