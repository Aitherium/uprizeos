'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS SPATIAL XR HUD & PINCH-FIRST QUICK RAIL

   Purpose-built for XREAL Aura (Android XR, 70° FOV, 1920x1200@120Hz, 32 PPD,
   hand-tracking + Compute Puck) and XREAL Air / One / 1S optical see-through
   glasses:
     • Pure #000000 optical transparency with crisp cyan/emerald luminous rims
     • 44px+ pinch-friendly touch/gaze targets inside the 70° FOV safe zone
     • 5 Spatial Tabs: Air-Pad, Air-Runes ($1 Cast + Teach), 4-Bank Stratagems,
       XR Optics & 3D Arc Calibration + Host Pairing, and Computer-Use Macros
     • Works 100% standalone inside UprizeOS AND bridges seamlessly to `awnix-xr`
       (:9455) over loopback, USB-C adb reverse, or paired AitherMesh Tailnet
   ═══════════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera,
  CameraOff,
  Compass,
  Cpu,
  Crosshair,
  Eye,
  FlipHorizontal,
  Hand,
  Layers,
  Link2,
  Mic,
  Plus,
  RotateCcw,
  Send,
  Sliders,
  Sparkles,
  Wand2,
  X,
  Zap,
} from 'lucide-react'
import {
  ARROW_GLYPH,
  XR_STRATAGEMS,
  classifyFlickDir,
  classifyMultiSwipe,
  formatStratSeq,
  loadXrRunes,
  parseXrPairString,
  recognizeAirRune,
  saveCustomXrRune,
  type Pt2,
  type XrArrowDir,
  type XrBackdropMode,
  type XrContrastPreset,
  type XrOpticsConfig,
  type XrRuneSpec,
  type XrStratagemBank,
} from '@/lib/xr-gestures'
import {
  fetchLocalXrStatus,
  sendLocalXrGesture,
  sendLocalXrImu,
  sendLocalXrMacro,
  sendLocalXrRune,
  sendLocalXrStratagem,
  setLocalXrDisplayMode,
  type XrHostStatus,
} from './xr-bridge'
import {
  HAND_SKELETON_EDGES,
  HandCamGestureEngine,
  loadBrowserHandLandmarker,
  type HandCamEvent,
  type MediaPipeHandLandmarker,
} from '@/lib/xr-hand-cam'
import type { UprizeWorkspaceId } from './waybar-top-bar'

export type XrHudTab = 'pad' | 'cam' | 'runes' | 'strat' | 'optics' | 'macros'

export interface XrSpatialHudProps {
  optics: XrOpticsConfig
  open: boolean
  initialTab?: XrHudTab
  workspace: UprizeWorkspaceId
  hostStatus: XrHostStatus | null
  onClose: () => void
  onOpenTab: (tab: XrHudTab) => void
  onUpdateOptics: (patch: Partial<XrOpticsConfig>) => void
  onExecuteAction: (action: string, payload?: Record<string, unknown>) => void
  onSelectWorkspace: (ws: UprizeWorkspaceId) => void
  onOpenRadial: () => void
  onToggleVoice: () => void
  onSpreadWindowsArc: () => void
  onHostStatusChange: (status: XrHostStatus | null) => void
}

const BANKS: readonly { id: XrStratagemBank; label: string; tone: string }[] = [
  { id: 'command', label: 'COMMAND', tone: 'text-cyan-300 border-cyan-400/50 bg-cyan-500/15' },
  { id: 'spirits', label: 'SPIRITS', tone: 'text-amber-300 border-amber-400/50 bg-amber-500/15' },
  { id: 'tactical', label: 'TACTICAL', tone: 'text-violet-300 border-violet-400/50 bg-violet-500/15' },
  { id: 'capture', label: 'CAPTURE', tone: 'text-rose-300 border-rose-400/50 bg-rose-500/15' },
]

const AUTOMATION_MACROS: readonly {
  id: string
  icon: string
  label: string
  desc: string
  localAction: string
}[] = [
  { id: 'glasses-focus-code', icon: '⌘', label: 'Focus Coding Arc', desc: 'Arrange Terminal + Copilot in 70° FOV & arm Dictate', localAction: 'uprize.macro.focus_code' },
  { id: 'glasses-spatial-desktop', icon: '✦', label: 'Live Agents 3D', desc: 'Jump to BeadSpace + open Spatial Copilot', localAction: 'uprize.ws2' },
  { id: 'glasses-agent-fix-screen', icon: '⚡', label: 'Aither Fix Screen', desc: 'Dispatch Agent-Do with active window context', localAction: 'uprize.agent_do' },
  { id: 'glasses-triage-cards', icon: '◈', label: 'Triage Decisions', desc: 'Open Aither Brain & Decision Inbox', localAction: 'uprize.brain' },
  { id: 'glasses-voice-dictate', icon: '🎙', label: 'Hands-Free Dictate', desc: 'Toggle local Whisper STT straight to cursor', localAction: 'uprize.voice' },
  { id: 'glasses-privacy-zen', icon: '◎', label: 'Void Focus Glass', desc: 'Switch to pure #000000 see-through Void Focus', localAction: 'xr.void_focus' },
]

export function XrSpatialHud({
  optics,
  open,
  initialTab = 'pad',
  workspace,
  hostStatus,
  onClose,
  onOpenTab,
  onUpdateOptics,
  onExecuteAction,
  onSelectWorkspace,
  onOpenRadial,
  onToggleVoice,
  onSpreadWindowsArc,
  onHostStatusChange,
}: XrSpatialHudProps) {
  const [tab, setTab] = useState<XrHudTab>(initialTab)
  const [toast, setToast] = useState('XR Ready')
  const [runes, setRunes] = useState<XrRuneSpec[]>(() => loadXrRunes())
  const [teachMode, setTeachMode] = useState(false)
  const [teachName, setTeachName] = useState('')
  const [teachGlyph, setTeachGlyph] = useState('✦')
  const [teachAction, setTeachAction] = useState('uprize.agent_do')
  const [runeNote, setRuneNote] = useState('Draw any symbol in one continuous stroke → release to cast')

  // Stratagem state
  const [bank, setBank] = useState<XrStratagemBank>('command')
  const [seqBuf, setSeqBuf] = useState<XrArrowDir[]>([])
  const seqTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const flickStartRef = useRef<{ x: number; y: number } | null>(null)

  // Spatial Pad multi-touch state
  const touchesRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const padStartRef = useRef<{ x: number; y: number; count: number; t: number } | null>(null)
  const pinchStartRef = useRef(0)
  const pinchActiveRef = useRef(false)
  const padMovedRef = useRef(false)
  const lastTapRef = useRef(0)
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [grabActive, setGrabActive] = useState(false)

  // Rune canvas state
  const runeCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const runePtsRef = useRef<Pt2[]>([])
  const runeDrawingRef = useRef(false)

  // Pairing & Agent-Do inputs
  const [pairInput, setPairInput] = useState('')
  const [agentPrompt, setAgentPrompt] = useState('')

  // Opt-In Webcam / Phone-Cam Hand Tracking state (Tier A — 100% client-side MediaPipe WASM)
  const [camActive, setCamActive] = useState(false)
  const [camLoading, setCamLoading] = useState(false)
  const [camFacing, setCamFacing] = useState<'user' | 'environment'>('user')
  const [camMirror, setCamMirror] = useState(true)
  const [camPose, setCamPose] = useState('idle')
  const [camFps, setCamFps] = useState(0)
  const [camLastAction, setCamLastAction] = useState('')
  const camVideoRef = useRef<HTMLVideoElement | null>(null)
  const camCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const camStreamRef = useRef<MediaStream | null>(null)
  const camLandmarkerRef = useRef<MediaPipeHandLandmarker | null>(null)
  const camEngineRef = useRef<HandCamGestureEngine | null>(null)
  const camRafRef = useRef<number>(0)
  const camRunningRef = useRef<boolean>(false)
  const camMirrorRef = useRef<boolean>(true)
  useEffect(() => {
    camMirrorRef.current = camMirror
  }, [camMirror])

  // Sync external initialTab requests
  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  const notify = useCallback((msg: string) => {
    setToast(msg)
  }, [])

  // Opt-in Browser DeviceOrientation Head-Pose IMU (for XREAL Aura browser / companion tablet)
  const imuBaseRef = useRef<{ alpha: number; beta: number } | null>(null)
  const imuPanLatchRef = useRef<number>(0)
  const imuLastPanRef = useRef<number>(0)
  useEffect(() => {
    if (!optics.enabled || !optics.imuEnabled || typeof window === 'undefined') return
    const onOrient = (ev: DeviceOrientationEvent) => {
      if (ev.alpha == null || ev.beta == null) return
      const yaw = ev.alpha
      const pitch = ev.beta
      if (!imuBaseRef.current) {
        imuBaseRef.current = { alpha: yaw, beta: pitch }
        return
      }
      const relYaw = (((yaw - imuBaseRef.current.alpha) + 540) % 360) - 180
      const relPitch = pitch - imuBaseRef.current.beta

      if (optics.imuHeadPanWorkspace) {
        const now = Date.now()
        if (Math.abs(relYaw) < 14) {
          imuPanLatchRef.current = 0
        } else if (now - imuLastPanRef.current > 1350) {
          if (relYaw >= 26 && imuPanLatchRef.current !== 1) {
            imuPanLatchRef.current = 1
            imuLastPanRef.current = now
            const nextWs = (workspace === 4 ? 1 : workspace + 1) as UprizeWorkspaceId
            onSelectWorkspace(nextWs)
            void sendLocalXrGesture('workspace.next')
            notify(`Head-Pan → WS ${nextWs}`)
          } else if (relYaw <= -26 && imuPanLatchRef.current !== -1) {
            imuPanLatchRef.current = -1
            imuLastPanRef.current = now
            const prevWs = (workspace === 1 ? 4 : workspace - 1) as UprizeWorkspaceId
            onSelectWorkspace(prevWs)
            void sendLocalXrGesture('workspace.prev')
            notify(`Head-Pan → WS ${prevWs}`)
          }
        }
      }
      void sendLocalXrImu({ yaw: relYaw, pitch: relPitch, roll: ev.gamma ?? 0 })
    }
    window.addEventListener('deviceorientation', onOrient, true)
    return () => window.removeEventListener('deviceorientation', onOrient, true)
  }, [optics.enabled, optics.imuEnabled, optics.imuHeadPanWorkspace, workspace, onSelectWorkspace, notify])

  const recenterImu = useCallback(() => {
    imuBaseRef.current = null
    imuPanLatchRef.current = 0
    void sendLocalXrImu({ recenter: true })
    notify('Head IMU recentered')
  }, [notify])

  // Stratagem engine
  const bankItems = useMemo(() => XR_STRATAGEMS.filter((s) => s.bank === bank), [bank])
  const stratCandidates = useMemo(() => {
    if (seqBuf.length === 0) return bankItems
    return bankItems.filter((s) => seqBuf.every((d, i) => s.seq[i] === d))
  }, [bankItems, seqBuf])

  const pushStratDir = useCallback(
    (dir: XrArrowDir) => {
      if (seqTimerRef.current) clearTimeout(seqTimerRef.current)
      seqTimerRef.current = setTimeout(() => setSeqBuf([]), 3500)
      void sendLocalXrStratagem({ dir, bank })

      setSeqBuf((prev) => {
        let next = [...prev, dir]
        let matches = bankItems.filter((s) => next.every((d, i) => s.seq[i] === d))
        if (matches.length === 0) {
          next = [dir]
          matches = bankItems.filter((s) => next.every((d, i) => s.seq[i] === d))
        }
        const exact = matches.find((s) => s.seq.length === next.length)
        if (exact) {
          onExecuteAction(exact.action)
          notify(`⚡ ${exact.label}`)
          return []
        }
        return matches.length > 0 ? next : []
      })
    },
    [bank, bankItems, onExecuteAction, notify],
  )

  // Rune canvas handlers
  const clearRuneCanvas = useCallback(() => {
    runePtsRef.current = []
    const c = runeCanvasRef.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (ctx) ctx.clearRect(0, 0, c.width, c.height)
  }, [])

  const onRuneDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = runeCanvasRef.current
    if (!c) return
    const rect = c.getBoundingClientRect()
    if (c.width !== Math.round(rect.width) || c.height !== Math.round(rect.height)) {
      c.width = Math.max(260, Math.round(rect.width))
      c.height = Math.max(180, Math.round(rect.height))
    }
    clearRuneCanvas()
    c.setPointerCapture(e.pointerId)
    runeDrawingRef.current = true
    runePtsRef.current = [[e.clientX - rect.left, e.clientY - rect.top]]
  }

  const onRuneMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!runeDrawingRef.current) return
    const c = runeCanvasRef.current
    if (!c) return
    const rect = c.getBoundingClientRect()
    const pt: Pt2 = [e.clientX - rect.left, e.clientY - rect.top]
    const pts = runePtsRef.current
    const prev = pts[pts.length - 1]
    pts.push(pt)
    const ctx = c.getContext('2d')
    if (ctx && prev) {
      ctx.strokeStyle = '#00E5FF'
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.shadowColor = '#00E5FF'
      ctx.shadowBlur = 14
      ctx.beginPath()
      ctx.moveTo(prev[0], prev[1])
      ctx.lineTo(pt[0], pt[1])
      ctx.stroke()
    }
  }

  const onRuneUp = () => {
    if (!runeDrawingRef.current) return
    runeDrawingRef.current = false
    const pts = [...runePtsRef.current]
    if (pts.length < 4) return

    if (teachMode) {
      const label = teachName.trim() || 'Custom Rune'
      const id = label.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 32) || 'custom'
      const updated = saveCustomXrRune({
        id,
        name: label,
        glyph: (teachGlyph.trim() || '✦').slice(0, 2),
        action: teachAction,
        templates: [pts],
      })
      setRunes(updated)
      setTeachMode(false)
      setTeachName('')
      setRuneNote(`✓ Taught ${teachGlyph || '✦'} ${label} — ready to cast!`)
      notify(`Taught rune: ${label}`)
      void sendLocalXrRune(pts, { teach: true, id, name: label, glyph: teachGlyph || '✦', cmd: 'awnix-agent-do' })
      return
    }

    const res = recognizeAirRune(pts, runes, 0.66)
    if (res.matched && res.rune) {
      setRuneNote(`✓ Cast ${res.rune.glyph} ${res.rune.name} (${Math.round(res.score * 100)}%)`)
      notify(`${res.rune.glyph} ${res.rune.name}`)
      onExecuteAction(res.rune.action)
      if (hostStatus?.ok) {
        void sendLocalXrRune(pts, { execute: false })
      }
    } else {
      setRuneNote(
        `No local match (${Math.round(res.score * 100)}% closest: ${res.closest?.name ?? 'none'}) — forwarding to awnix-xr`,
      )
      void sendLocalXrRune(pts, { execute: true }).then((r) => {
        if (r.matched && r.name) {
          setRuneNote(`✓ Host cast ${r.name} (${Math.round((r.score ?? 1) * 100)}%)`)
          notify(`Host rune: ${r.name}`)
        }
      })
    }
  }

  // Multi-touch Spatial Pad handlers
  const onPadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    touchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    padMovedRef.current = false
    const cnt = touchesRef.current.size
    if (cnt === 1) {
      padStartRef.current = { x: e.clientX, y: e.clientY, count: 1, t: Date.now() }
      holdTimerRef.current = setTimeout(() => {
        if (!padMovedRef.current && touchesRef.current.size === 1) {
          padMovedRef.current = true
          void sendLocalXrGesture('pointer.rclick')
          notify('Right-Click')
        }
      }, 450)
    } else {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current)
      if (cnt === 2) {
        const pts = [...touchesRef.current.values()]
        pinchStartRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
        pinchActiveRef.current = false
      }
      padStartRef.current = { x: e.clientX, y: e.clientY, count: cnt, t: Date.now() }
    }
  }

  const onPadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = touchesRef.current.get(e.pointerId)
    if (!prev) return
    const dx = e.clientX - prev.x
    const dy = e.clientY - prev.y
    touchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (Math.hypot(dx, dy) > 2) {
      padMovedRef.current = true
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current)
    }
    const cnt = touchesRef.current.size
    if (cnt === 1 && padStartRef.current) {
      if (grabActive) {
        void sendLocalXrGesture('window.grab_move', {
          dx: e.clientX - padStartRef.current.x,
          dy: e.clientY - padStartRef.current.y,
        })
      } else {
        void sendLocalXrGesture('pointer.rel', { dx, dy })
      }
    } else if (cnt === 2) {
      const pts = [...touchesRef.current.values()]
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
      if (pinchStartRef.current > 32 && Math.abs(dist - pinchStartRef.current) > 28) {
        if (!pinchActiveRef.current) {
          pinchActiveRef.current = true
          void sendLocalXrGesture('window.resize_begin')
        }
        void sendLocalXrGesture('window.resize_update', { scale: dist / pinchStartRef.current })
      } else if (!pinchActiveRef.current && Math.abs(dx) + Math.abs(dy) > 1.5) {
        void sendLocalXrGesture('pointer.scroll', { dx: -dx * 0.18, dy: -dy * 0.18 })
      }
    }
  }

  const onPadUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current)
    const cnt = touchesRef.current.size
    const cur = touchesRef.current.get(e.pointerId) ?? { x: e.clientX, y: e.clientY }
    touchesRef.current.delete(e.pointerId)
    if (pinchActiveRef.current && touchesRef.current.size < 2) {
      pinchActiveRef.current = false
      void sendLocalXrGesture('window.resize_end')
      notify('Window Resized')
      return
    }
    if (!padMovedRef.current && cnt === 1) {
      const now = Date.now()
      if (now - lastTapRef.current < 280) {
        lastTapRef.current = 0
        void sendLocalXrGesture('pointer.dblclick')
        notify('Double-Click')
      } else {
        lastTapRef.current = now
        void sendLocalXrGesture('pointer.click')
        notify('Click')
      }
      return
    }
    if (padStartRef.current && cnt >= 3) {
      const swipe = classifyMultiSwipe(cnt, cur.x - padStartRef.current.x, cur.y - padStartRef.current.y)
      if (swipe) {
        if (swipe === 'workspace.next') onSelectWorkspace((workspace === 4 ? 1 : workspace + 1) as UprizeWorkspaceId)
        else if (swipe === 'workspace.prev') onSelectWorkspace((workspace === 1 ? 4 : workspace - 1) as UprizeWorkspaceId)
        void sendLocalXrGesture(swipe)
        notify(`Gesture: ${swipe}`)
      }
    }
  }

  const handlePairSubmit = async () => {
    const parsed = parseXrPairString(pairInput)
    if (!parsed) {
      notify('Invalid pairing link (requires private LAN/Tailnet/127.0.0.1 aither://xr?...)')
      return
    }
    onUpdateOptics({ remoteHostUrl: parsed.baseUrl, remoteToken: parsed.token })
    const st = await fetchLocalXrStatus(parsed.baseUrl, parsed.token)
    onHostStatusChange(st)
    notify(st?.ok ? `✓ Paired → ${st.hostname ?? parsed.baseUrl}` : `Saved ${parsed.baseUrl} (host unreachable)`)
    setPairInput('')
  }

  const dispatchHandCamEvent = useCallback(
    (ev: HandCamEvent) => {
      switch (ev.kind) {
        case 'pointer.rel':
          void sendLocalXrGesture('pointer.rel', { dx: ev.dx, dy: ev.dy })
          return
        case 'pointer.scroll':
          void sendLocalXrGesture('pointer.scroll', { dx: ev.dx, dy: ev.dy })
          return
        case 'pointer.click':
        case 'pointer.dblclick':
        case 'pointer.rclick':
        case 'pointer.down':
        case 'pointer.up':
        case 'window.maximize':
        case 'window.minimize':
        case 'window.resize_begin':
        case 'window.resize_end':
          void sendLocalXrGesture(ev.kind)
          setCamLastAction(ev.kind)
          notify(`✋ ${ev.kind}`)
          return
        case 'window.resize_update':
          void sendLocalXrGesture('window.resize_update', { scale: ev.scale })
          return
        case 'workspace.next': {
          const nextWs = (workspace === 4 ? 1 : workspace + 1) as UprizeWorkspaceId
          onSelectWorkspace(nextWs)
          void sendLocalXrGesture('workspace.next')
          setCamLastAction(`workspace.next → WS ${nextWs}`)
          notify(`✋ Palm Flick → WS ${nextWs}`)
          return
        }
        case 'workspace.prev': {
          const prevWs = (workspace === 1 ? 4 : workspace - 1) as UprizeWorkspaceId
          onSelectWorkspace(prevWs)
          void sendLocalXrGesture('workspace.prev')
          setCamLastAction(`workspace.prev → WS ${prevWs}`)
          notify(`✋ Palm Flick → WS ${prevWs}`)
          return
        }
        case 'voice.dictate':
          onToggleVoice()
          void sendLocalXrGesture('voice.dictate')
          setCamLastAction('voice.dictate')
          notify('🤙 Shaka → Aither Voice')
          return
        case 'stratagem.dir':
          pushStratDir(ev.dir)
          setCamLastAction(`stratagem ${ARROW_GLYPH[ev.dir]}`)
          return
        case 'rune.stroke': {
          const hit = recognizeAirRune(ev.points, runes, 0.66)
          if (hit.matched && hit.rune) {
            onExecuteAction(hit.rune.action)
            setCamLastAction(`rune ${hit.rune.glyph} ${hit.rune.name}`)
            notify(`✧ Air-Rune: ${hit.rune.glyph} ${hit.rune.name}`)
          }
          void sendLocalXrRune(ev.points, { execute: true })
          return
        }
      }
    },
    [notify, onExecuteAction, onSelectWorkspace, onToggleVoice, pushStratDir, runes, workspace],
  )

  const stopHandCam = useCallback(() => {
    camRunningRef.current = false
    if (camRafRef.current) {
      cancelAnimationFrame(camRafRef.current)
      camRafRef.current = 0
    }
    if (camStreamRef.current) {
      for (const track of camStreamRef.current.getTracks()) track.stop()
      camStreamRef.current = null
    }
    if (camVideoRef.current) camVideoRef.current.srcObject = null
    camEngineRef.current?.reset()
    setCamActive(false)
    setCamLoading(false)
    setCamPose('idle')
    setCamFps(0)
  }, [])

  const startHandCam = useCallback(
    async (facingOverride?: 'user' | 'environment') => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        notify('Camera API unavailable in this browser context (requires HTTPS or localhost)')
        return
      }
      const targetFacing = facingOverride ?? camFacing
      stopHandCam()
      setCamLoading(true)
      notify('Loading on-device MediaPipe HandLandmarker…')
      try {
        if (!camLandmarkerRef.current) {
          camLandmarkerRef.current = await loadBrowserHandLandmarker()
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: targetFacing,
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 60 },
          },
          audio: false,
        })
        camStreamRef.current = stream
        const video = camVideoRef.current
        if (!video) {
          for (const t of stream.getTracks()) t.stop()
          camStreamRef.current = null
          setCamLoading(false)
          return
        }
        video.srcObject = stream
        await video.play()
        camEngineRef.current = new HandCamGestureEngine({ mirrorX: camMirrorRef.current })
        camRunningRef.current = true
        setCamActive(true)
        setCamLoading(false)
        notify('📷 Hand Cam LIVE (640×480 on-device)')

        let frames = 0
        let fpsAt = performance.now()
        const tick = () => {
          if (!camRunningRef.current) return
          camRafRef.current = requestAnimationFrame(tick)
          const v = camVideoRef.current
          const c = camCanvasRef.current
          const lm = camLandmarkerRef.current
          const eng = camEngineRef.current
          if (!v || !lm || !eng || v.readyState < 2) return
          const nowMs = performance.now()
          const det = lm.detectForVideo(v, nowMs)
          const hands = det.landmarks ?? []

          // Draw faint video + crisp cyan/emerald 21-landmark wireframe on #000000 canvas (only when HUD Cam tab is mounted)
          const ctx = c ? c.getContext('2d') : null
          if (ctx && c) {
            ctx.clearRect(0, 0, c.width, c.height)
            const mir = camMirrorRef.current
            ctx.save()
            ctx.globalAlpha = 0.28
            if (mir) {
              ctx.translate(c.width, 0)
              ctx.scale(-1, 1)
            }
            ctx.drawImage(v, 0, 0, c.width, c.height)
            ctx.restore()
            for (const h of hands) {
              ctx.strokeStyle = '#00E5FF'
              ctx.lineWidth = 2.5
              for (const [a, b] of HAND_SKELETON_EDGES) {
                const pa = h[a]
                const pb = h[b]
                if (!pa || !pb) continue
                ctx.beginPath()
                ctx.moveTo((mir ? 1 - pa.x : pa.x) * c.width, pa.y * c.height)
                ctx.lineTo((mir ? 1 - pb.x : pb.x) * c.width, pb.y * c.height)
                ctx.stroke()
              }
              ctx.fillStyle = '#34D399'
              for (const pt of h) {
                ctx.beginPath()
                ctx.arc((mir ? 1 - pt.x : pt.x) * c.width, pt.y * c.height, 3.5, 0, Math.PI * 2)
                ctx.fill()
              }
            }
          }

          const out = eng.processFrame(hands, nowMs / 1000)
          setCamPose(out.pinchFrozen ? `${out.pose} [freeze]` : out.pose)
          for (const ev of out.events) dispatchHandCamEvent(ev)

          frames += 1
          if (nowMs - fpsAt >= 1000) {
            setCamFps(frames)
            frames = 0
            fpsAt = nowMs
          }
        }
        camRafRef.current = requestAnimationFrame(tick)
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        notify(`✕ Hand Cam error: ${msg}`)
        stopHandCam()
      }
    },
    [camFacing, dispatchHandCamEvent, notify, stopHandCam],
  )

  // Always release webcam hardware tracks cleanly on unmount
  useEffect(() => () => stopHandCam(), [stopHandCam])

  const dispatchAgentBar = (forceType: boolean) => {
    const clean = agentPrompt.trim()
    if (!clean) return
    setAgentPrompt('')
    if (forceType || clean.startsWith('/type ')) {
      const txt = clean.startsWith('/type ') ? clean.slice(6) : clean
      void sendLocalXrGesture('input.type', { text: txt })
      notify(`Typed ${txt.length} chars`)
    } else {
      onExecuteAction('uprize.agent_do', { prompt: clean })
      void sendLocalXrGesture('agent.do', { prompt: clean })
      notify('⚡ Agent-Do dispatched')
    }
  }

  return (
    <>
      {/* Persistent hidden video element so Hand Cam keeps tracking even after closing the HUD */}
      <video
        ref={camVideoRef}
        playsInline
        muted
        className="pointer-events-none fixed -left-[9999px] top-0 h-px w-px opacity-0"
      />
      {/* ── FLOATING PINCH-FIRST XR QUICK RAIL (visible whenever XR Glass Mode is ON) ── */}
      {optics.enabled && (
        <div
          data-os-hit=""
          data-uprize-xr-rail="true"
          className="pointer-events-auto fixed left-1/2 z-[46] flex -translate-x-1/2 items-center gap-1.5 rounded-2xl border border-cyan-400/50 bg-black/92 px-2.5 py-1.5 shadow-[0_0_28px_rgba(0,229,255,0.22)]"
          style={{ bottom: 'calc(var(--awnix-bottom-inset, 64px) + 12px)' }}
        >
          <button
            type="button"
            onClick={onOpenRadial}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25"
            title="Summon 2-Tier Spirit Radial Wheel"
          >
            <Sparkles className="h-3.5 w-3.5" /> Radial
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleVoice()
              void sendLocalXrGesture('voice.dictate')
            }}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25"
            title="Voice Command & Whisper Dictate"
          >
            <Mic className="h-3.5 w-3.5" /> Voice
          </button>
          <button
            type="button"
            onClick={() => onOpenTab('pad')}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 text-xs font-bold text-slate-100 transition hover:border-cyan-400/50"
            title="Spatial Air-Pad & Host Pointer"
          >
            <Hand className="h-3.5 w-3.5 text-cyan-300" /> Pad
          </button>
          <button
            type="button"
            onClick={() => onOpenTab('cam')}
            className={`flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
              camActive
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : 'border-white/15 bg-white/[0.05] text-slate-100 hover:border-cyan-400/50'
            }`}
            title="Opt-In Webcam / Phone-Cam 21-Landmark Hand Tracking"
          >
            <Camera className="h-3.5 w-3.5 text-emerald-300" /> {camActive ? 'Cam LIVE' : 'Hand Cam'}
          </button>
          <button
            type="button"
            onClick={() => onOpenTab('runes')}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 text-xs font-bold text-slate-100 transition hover:border-cyan-400/50"
            title="Air-Runes ($1 Unistroke Cast)"
          >
            <Wand2 className="h-3.5 w-3.5 text-cyan-300" /> Runes
          </button>
          <button
            type="button"
            onClick={() => onOpenTab('strat')}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 text-xs font-bold text-slate-100 transition hover:border-amber-400/50"
            title="4-Bank Tactical Air-Stratagems"
          >
            <Zap className="h-3.5 w-3.5 text-amber-300" /> Strat
          </button>
          <button
            type="button"
            onClick={onSpreadWindowsArc}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 text-xs font-bold text-slate-100 transition hover:border-violet-400/50"
            title="Arrange Open Windows in 70° FOV Spatial Arc"
          >
            <Layers className="h-3.5 w-3.5 text-violet-300" /> 3D Arc
          </button>
          <button
            type="button"
            onClick={() => onOpenTab('optics')}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 text-xs font-bold text-slate-100 transition hover:border-cyan-400/50"
            title="XR Optics, Scale, IMU & awnix-xr Pairing"
          >
            <Sliders className="h-3.5 w-3.5 text-cyan-300" /> Optics
          </button>
        </div>
      )}

      {/* ── FLOATING OLED-BLACK SPATIAL XR COMMAND DECK ── */}
      {open && (
        <div
          data-os-hit=""
          data-uprize-xr-hud="true"
          className="pointer-events-auto fixed inset-x-4 top-[52px] z-[58] mx-auto flex max-h-[calc(100vh-144px)] max-w-[920px] flex-col overflow-hidden rounded-2xl border-2 border-cyan-400/55 bg-[#000000]/96 shadow-[0_0_50px_rgba(0,229,255,0.22)]"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center gap-2 border-b border-cyan-400/30 bg-[#02060E] px-4 py-2.5">
            <span className="font-mono text-sm font-extrabold tracking-wider text-cyan-300">
              ◈ UPRIZE XR COMMAND DECK
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                hostStatus?.ok
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-600/50 bg-black text-slate-400'
              }`}
            >
              {hostStatus?.ok
                ? `● awnix-xr: ${hostStatus.hostname || 'linked'}${hostStatus.hardware?.connected ? ' · XREAL LIVE' : ''}`
                : '○ Standalone XR Mode'}
            </span>
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['pad', '✋ Air-Pad'],
                  ['cam', camActive ? '📷 Cam LIVE' : '📷 Hand Cam'],
                  ['runes', '✧ Runes'],
                  ['strat', '⚡ Stratagems'],
                  ['optics', '⚙ Optics'],
                  ['macros', '🤖 Macros'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`min-h-[38px] rounded-xl border px-3 text-xs font-bold transition ${
                    tab === id
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : 'border-white/15 bg-black/70 text-slate-300 hover:border-cyan-400/40'
                  }`}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close XR Command Deck"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black/70 text-slate-300 hover:border-rose-400/60 hover:text-rose-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
            {/* TAB 1: SPATIAL AIR-PAD */}
            {tab === 'pad' && (
              <>
                <div className="flex flex-wrap gap-2">
                  {[
                    ['◂ Prev WS', async () => { onSelectWorkspace((workspace === 1 ? 4 : workspace - 1) as UprizeWorkspaceId); const ok = await sendLocalXrGesture('workspace.prev'); notify(ok ? 'Prev WS' : 'Workspace switched (host :9455 offline)') }],
                    ['Next WS ▸', async () => { onSelectWorkspace((workspace === 4 ? 1 : workspace + 1) as UprizeWorkspaceId); const ok = await sendLocalXrGesture('workspace.next'); notify(ok ? 'Next WS' : 'Workspace switched (host :9455 offline)') }],
                    ['◫ 3D Arc', () => { onSpreadWindowsArc(); notify('Windows arranged in 70° FOV arc') }],
                    ['◧ Snap L', async () => { const ok = await sendLocalXrGesture('window.snap_left'); notify(ok ? 'Snap Left' : 'Standalone XR (:9455 offline)') }],
                    ['◨ Snap R', async () => { const ok = await sendLocalXrGesture('window.snap_right'); notify(ok ? 'Snap Right' : 'Standalone XR (:9455 offline)') }],
                    ['⛶ Max', async () => { const ok = await sendLocalXrGesture('window.maximize'); notify(ok ? 'Maximize' : 'Standalone XR (:9455 offline)') }],
                    ['↓ Park', async () => { const ok = await sendLocalXrGesture('window.minimize'); notify(ok ? 'Parked to Stage' : 'Standalone XR (:9455 offline)') }],
                    ['⊞ Mission', async () => { const ok = await sendLocalXrGesture('mission_control'); notify(ok ? 'Mission Control' : 'Standalone XR (:9455 offline)') }],
                  ].map(([label, fn]) => (
                    <button
                      key={label as string}
                      type="button"
                      onClick={() => { void (fn as () => void | Promise<void>)() }}
                      className="min-h-[42px] rounded-xl border border-cyan-400/30 bg-[#050B14] px-3.5 text-xs font-bold text-slate-100 hover:border-cyan-400 hover:bg-cyan-500/15"
                    >
                      {label as string}
                    </button>
                  ))}
                </div>

                <div
                  onPointerDown={onPadDown}
                  onPointerMove={onPadMove}
                  onPointerUp={onPadUp}
                  className="flex min-h-[230px] flex-1 touch-none select-none flex-col items-center justify-center rounded-2xl border-2 border-cyan-400/45 bg-[radial-gradient(circle_at_50%_45%,rgba(0,229,255,0.12),rgba(0,0,0,0.96)_72%)] p-5 text-center"
                >
                  <p className="text-sm font-semibold text-cyan-200">
                    Hand-Pinch / Compute Puck Multi-Touch Spatial Surface
                  </p>
                  <p className="mt-2 max-w-xl text-xs leading-6 text-slate-400">
                    <b className="text-cyan-300">1F Slide</b> Pointer · <b className="text-cyan-300">Tap</b> Click ·{' '}
                    <b className="text-cyan-300">2-Tap</b> Double-Click · <b className="text-cyan-300">Hold</b> Right-Click
                    <br />
                    <b className="text-cyan-300">2F Slide</b> Smooth Scroll · <b className="text-cyan-300">2F Pinch</b> Live Window Resize
                    <br />
                    <b className="text-cyan-300">3F Swipe</b> Workspaces / Max / Park · <b className="text-cyan-300">4F Swipe</b> Mission Control / Stage
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => { void sendLocalXrGesture('pointer.click').then((ok) => notify(ok ? 'Left Click' : 'Standalone XR (:9455 offline)')) }}
                    className="min-h-[42px] rounded-xl border border-cyan-400/60 bg-cyan-500/20 px-4 text-xs font-bold text-cyan-200"
                  >
                    Left Click
                  </button>
                  <button
                    type="button"
                    onClick={() => { void sendLocalXrGesture('pointer.rclick').then((ok) => notify(ok ? 'Right Click' : 'Standalone XR (:9455 offline)')) }}
                    className="min-h-[42px] rounded-xl border border-white/15 bg-[#050B14] px-4 text-xs font-bold text-slate-200"
                  >
                    Right Click
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !grabActive
                      setGrabActive(next)
                      void sendLocalXrGesture(next ? 'window.grab_begin' : 'window.grab_end').then((ok) =>
                        notify(ok ? (next ? 'Window Grab ON' : 'Window Released') : 'Standalone XR (:9455 offline)'),
                      )
                    }}
                    className={`min-h-[42px] rounded-xl border px-4 text-xs font-bold ${
                      grabActive
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/15 bg-[#050B14] text-slate-200'
                    }`}
                  >
                    ✋ {grabActive ? 'Release Window' : 'Grab Window'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { void sendLocalXrGesture('draw_type.open').then((ok) => notify(ok ? 'Draw-to-Type OCR' : 'Standalone XR (:9455 offline)')) }}
                    className="min-h-[42px] rounded-xl border border-white/15 bg-[#050B14] px-4 text-xs font-bold text-slate-200"
                  >
                    ✎ Draw-Type OCR
                  </button>
                  <button
                    type="button"
                    onClick={() => { void sendLocalXrGesture('vision.ask').then((ok) => notify(ok ? 'Vision Snip' : 'Standalone XR (:9455 offline)')) }}
                    className="min-h-[42px] rounded-xl border border-white/15 bg-[#050B14] px-4 text-xs font-bold text-slate-200"
                  >
                    👁 Vision Ask
                  </button>
                </div>
              </>
            )}

            {/* TAB 2: AIR-RUNES ($1 UNISTROKE CAST + TEACH) */}
            {tab === 'runes' && (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  {runes.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => { onExecuteAction(r.action); notify(`${r.glyph} ${r.name}`) }}
                      className="rounded-full border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                    >
                      {r.glyph} {r.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setTeachMode((v) => !v)}
                    className={`ml-auto flex min-h-[34px] items-center gap-1 rounded-full border px-3 text-xs font-bold ${
                      teachMode
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/20 bg-black text-slate-200'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" /> {teachMode ? 'Cancel Teach' : 'Teach Rune'}
                  </button>
                </div>

                {teachMode && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 p-2.5">
                    <input
                      type="text"
                      value={teachName}
                      onChange={(e) => setTeachName(e.target.value)}
                      placeholder="Rune name (e.g. Code Forge)"
                      className="min-h-[38px] flex-1 rounded-lg border border-white/20 bg-black px-3 text-xs text-white outline-none focus:border-cyan-400"
                    />
                    <input
                      type="text"
                      value={teachGlyph}
                      onChange={(e) => setTeachGlyph(e.target.value)}
                      maxLength={2}
                      className="min-h-[38px] w-14 rounded-lg border border-white/20 bg-black text-center text-sm text-cyan-300 outline-none"
                    />
                    <select
                      value={teachAction}
                      onChange={(e) => setTeachAction(e.target.value)}
                      className="min-h-[38px] rounded-lg border border-white/20 bg-black px-2.5 text-xs text-slate-200"
                    >
                      <option value="uprize.agent_do">Aither Agent-Do</option>
                      <option value="uprize.copilot">Spatial Copilot</option>
                      <option value="uprize.voice">Voice & Dictate</option>
                      <option value="uprize.radial">Radial Constellation</option>
                      <option value="uprize.ws2">BeadSpace 3D Agents</option>
                      <option value="uprize.ws3">3D Earth Globe</option>
                      <option value="uprize.spread_arc">3D Window Arc</option>
                      <option value="uprize.terminal">Terminal</option>
                    </select>
                    <span className="text-[11px] font-semibold text-amber-200">Now draw your stroke below →</span>
                  </div>
                )}

                <div className="relative h-[230px] overflow-hidden rounded-2xl border-2 border-cyan-400/50 bg-[#02050A]">
                  <canvas
                    ref={runeCanvasRef}
                    onPointerDown={onRuneDown}
                    onPointerMove={onRuneMove}
                    onPointerUp={onRuneUp}
                    className="h-full w-full touch-none cursor-crosshair"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-cyan-300">{runeNote}</span>
                  <button
                    type="button"
                    onClick={clearRuneCanvas}
                    className="min-h-[36px] rounded-lg border border-white/15 bg-black px-3 text-xs font-bold text-slate-300"
                  >
                    Clear Ink
                  </button>
                </div>
              </>
            )}

            {/* TAB 3: TACTICAL 4-BANK STRATAGEMS */}
            {tab === 'strat' && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {BANKS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => { setBank(b.id); setSeqBuf([]); void sendLocalXrStratagem({ bank: b.id }) }}
                      className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-extrabold tracking-wider ${
                        bank === b.id ? b.tone : 'border-white/15 bg-black text-slate-400'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                  <span className="ml-auto font-mono text-xl font-black tracking-[0.25em] text-cyan-300">
                    {seqBuf.length > 0 ? formatStratSeq(seqBuf) : `[${bank.toUpperCase()}]`}
                  </span>
                  <button
                    type="button"
                    onClick={() => { setSeqBuf([]); void sendLocalXrStratagem({ reset: true }) }}
                    className="min-h-[38px] rounded-xl border border-white/15 bg-black px-3 text-xs font-bold text-slate-300"
                  >
                    Reset
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-[240px_1fr]">
                  {/* Flick & Pinch D-Pad */}
                  <div
                    onPointerDown={(e) => { flickStartRef.current = { x: e.clientX, y: e.clientY } }}
                    onPointerUp={(e) => {
                      if (!flickStartRef.current) return
                      const d = classifyFlickDir(e.clientX - flickStartRef.current.x, e.clientY - flickStartRef.current.y)
                      flickStartRef.current = null
                      if (d) pushStratDir(d)
                    }}
                    className="grid touch-none grid-cols-3 grid-rows-3 place-items-center gap-2 rounded-2xl border border-cyan-400/35 bg-[#030710] p-3"
                  >
                    <div />
                    <button type="button" onClick={() => pushStratDir('U')} className="h-14 w-16 rounded-xl border border-cyan-400/50 bg-cyan-500/15 text-2xl font-black text-cyan-200 active:bg-cyan-500/35">{ARROW_GLYPH.U}</button>
                    <div />
                    <button type="button" onClick={() => pushStratDir('L')} className="h-14 w-16 rounded-xl border border-cyan-400/50 bg-cyan-500/15 text-2xl font-black text-cyan-200 active:bg-cyan-500/35">{ARROW_GLYPH.L}</button>
                    <button type="button" onClick={() => setSeqBuf([])} className="h-14 w-16 rounded-xl border border-white/15 bg-black text-[11px] font-bold text-slate-400">FLICK</button>
                    <button type="button" onClick={() => pushStratDir('R')} className="h-14 w-16 rounded-xl border border-cyan-400/50 bg-cyan-500/15 text-2xl font-black text-cyan-200 active:bg-cyan-500/35">{ARROW_GLYPH.R}</button>
                    <div />
                    <button type="button" onClick={() => pushStratDir('D')} className="h-14 w-16 rounded-xl border border-cyan-400/50 bg-cyan-500/15 text-2xl font-black text-cyan-200 active:bg-cyan-500/35">{ARROW_GLYPH.D}</button>
                    <div />
                  </div>

                  {/* Prefix-Filtered Stratagem Cards */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {stratCandidates.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => { onExecuteAction(item.action); notify(`⚡ ${item.label}`) }}
                        className="flex flex-col items-start gap-1 rounded-xl border border-white/15 bg-[#050B14] p-3 text-left transition hover:border-cyan-400/60"
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-white">{item.icon} {item.label}</span>
                          <span className="font-mono text-sm font-black tracking-widest text-cyan-300">{formatStratSeq(item.seq)}</span>
                        </div>
                        <span className="text-[11px] text-slate-400">{item.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* TAB 4: XR OPTICS, 70° FOV CALIBRATION, IMU & HOST PAIRING */}
            {tab === 'optics' && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* Optical Backdrop & Contrast */}
                <div className="flex flex-col gap-2.5 rounded-xl border border-cyan-400/30 bg-[#040912] p-3.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                    <Eye className="h-4 w-4" /> Micro-OLED Prism Optics
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['prism_clear', 'Prism Clear (30% Swarm)'],
                        ['spatial_swarm', 'Spatial Swarm (OLED Black)'],
                        ['void_focus', 'Void Focus (100% Clear Air)'],
                      ] as [XrBackdropMode, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => { onUpdateOptics({ enabled: true, backdrop: id }); notify(`Backdrop: ${label}`) }}
                        className={`min-h-[38px] rounded-lg border px-3 text-xs font-bold ${
                          optics.backdrop === id
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                            : 'border-white/15 bg-black text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="text-[11px] font-semibold text-slate-400">Optical Contrast & 32 PPD Scale</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['prism', 'daylight', 'cinema'] as XrContrastPreset[]).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => onUpdateOptics({ enabled: true, contrast: c })}
                        className={`min-h-[36px] rounded-lg border px-3 text-xs font-bold capitalize ${
                          optics.contrast === c
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : 'border-white/15 bg-black text-slate-300'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                    {([90, 100, 115, 130] as const).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => onUpdateOptics({ enabled: true, scalePct: sc })}
                        className={`min-h-[36px] rounded-lg border px-2.5 font-mono text-xs font-bold ${
                          optics.scalePct === sc
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                            : 'border-white/15 bg-black text-slate-300'
                        }`}
                      >
                        {sc}%
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onUpdateOptics({ fovSafeMargin: !optics.fovSafeMargin })}
                      className={`min-h-[38px] rounded-lg border px-3 text-xs font-bold ${
                        optics.fovSafeMargin ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200' : 'border-white/15 bg-black text-slate-400'
                      }`}
                    >
                      70° FOV Edge Safe-Zone: {optics.fovSafeMargin ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateOptics({ pinchTargets: !optics.pinchTargets })}
                      className={`min-h-[38px] rounded-lg border px-3 text-xs font-bold ${
                        optics.pinchTargets ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200' : 'border-white/15 bg-black text-slate-400'
                      }`}
                    >
                      44px Pinch Targets: {optics.pinchTargets ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>

                {/* Head-Pose IMU & 3D Workspace Arc + awnix-xr Host Link */}
                <div className="flex flex-col gap-2.5 rounded-xl border border-cyan-400/30 bg-[#040912] p-3.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                    <Compass className="h-4 w-4" /> Head-Pose IMU & Spatial Arc
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateOptics({ imuEnabled: !optics.imuEnabled })}
                      className={`min-h-[38px] rounded-lg border px-3 text-xs font-bold ${
                        optics.imuEnabled ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200' : 'border-white/15 bg-black text-slate-300'
                      }`}
                    >
                      Head IMU: {optics.imuEnabled ? 'LIVE' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateOptics({ imuEnabled: true, imuHeadPanWorkspace: !optics.imuHeadPanWorkspace })}
                      className={`min-h-[38px] rounded-lg border px-3 text-xs font-bold ${
                        optics.imuHeadPanWorkspace ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200' : 'border-white/15 bg-black text-slate-300'
                      }`}
                    >
                      Head-Pan Spaces: {optics.imuHeadPanWorkspace ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={recenterImu}
                      className="flex min-h-[38px] items-center gap-1 rounded-lg border border-white/20 bg-black px-3 text-xs font-bold text-slate-200"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Recenter
                    </button>
                  </div>

                  <div className="flex items-center gap-2 pt-1 text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                    <Link2 className="h-4 w-4" /> Pair `awnix-xr` Desktop Host
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={pairInput}
                      onChange={(e) => setPairInput(e.target.value)}
                      placeholder="Paste aither://xr?... from `awnix-xr pair`"
                      className="min-h-[38px] flex-1 rounded-lg border border-white/20 bg-black px-3 font-mono text-xs text-white outline-none focus:border-cyan-400"
                    />
                    <button
                      type="button"
                      onClick={() => { void handlePairSubmit() }}
                      className="min-h-[38px] rounded-lg border border-cyan-400/60 bg-cyan-500/20 px-3 text-xs font-bold text-cyan-200"
                    >
                      Pair
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => { void setLocalXrDisplayMode('virtual-add').then((ok) => notify(ok ? '+ Virtual XR Monitor (XREAL-V1)' : 'Virtual display requires host :9455')) }}
                      className="min-h-[36px] rounded-lg border border-white/15 bg-black px-3 text-xs font-bold text-slate-200"
                    >
                      + Virtual XR Monitor
                    </button>
                    <button
                      type="button"
                      onClick={() => { void setLocalXrDisplayMode('virtual-remove').then((ok) => notify(ok ? 'Removed XREAL-V1' : 'Virtual display requires host :9455')) }}
                      className="min-h-[36px] rounded-lg border border-white/15 bg-black px-3 text-xs font-bold text-slate-400"
                    >
                      − Virtual Monitor
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: COMPUTER-USE AUTOMATIONS */}
            {tab === 'cam' && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={camLoading}
                    onClick={() => {
                      if (camActive) stopHandCam()
                      else void startHandCam()
                    }}
                    className={`flex min-h-[42px] items-center gap-1.5 rounded-xl border px-4 text-xs font-extrabold transition ${
                      camActive
                        ? 'border-rose-400/60 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                        : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                    }`}
                  >
                    {camActive ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                    {camLoading ? 'Loading HandLandmarker…' : camActive ? 'Stop Hand Cam' : 'Start Webcam / Phone Hand Cam'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = camFacing === 'user' ? 'environment' : 'user'
                      setCamFacing(next)
                      if (camActive) void startHandCam(next)
                      else notify(`Camera: ${next === 'user' ? 'Front / Selfie' : 'Rear / World'}`)
                    }}
                    className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#050B14] px-3 text-xs font-bold text-slate-100 hover:border-cyan-400/60"
                  >
                    <FlipHorizontal className="h-3.5 w-3.5 text-cyan-300" />
                    {camFacing === 'user' ? 'Front Cam' : 'Rear Cam'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !camMirror
                      setCamMirror(next)
                      if (camEngineRef.current) {
                        camEngineRef.current = new HandCamGestureEngine({ mirrorX: next })
                      }
                    }}
                    className="min-h-[42px] rounded-xl border border-white/15 bg-[#050B14] px-3 text-xs font-bold text-slate-200"
                  >
                    Mirror: {camMirror ? 'ON' : 'OFF'}
                  </button>
                  <span className="rounded-full border border-cyan-400/40 bg-black px-2.5 py-1 font-mono text-[11px] text-cyan-300">
                    pose: {camPose}
                  </span>
                  <span className="rounded-full border border-white/15 bg-black px-2.5 py-1 font-mono text-[11px] text-slate-300">
                    {camFps} fps
                  </span>
                  {camLastAction && (
                    <span className="rounded-full border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300">
                      {camLastAction}
                    </span>
                  )}
                </div>

                <div className="relative flex h-[280px] w-full items-center justify-center overflow-hidden rounded-2xl border border-cyan-400/40 bg-black">
                  <canvas
                    ref={camCanvasRef}
                    width={640}
                    height={480}
                    className="relative h-full w-full object-contain"
                  />
                  {!camActive && (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
                      <span className="font-mono text-xs font-bold tracking-wider text-cyan-300">
                        100% ON-DEVICE MEDIAPIPE HAND TRACKING · ZERO FRAMES LEAVE DEVICE
                      </span>
                      <p className="max-w-xl text-xs leading-5 text-slate-400">
                        Works on your laptop webcam or any propped phone browser. One-Euro smoothing +
                        90ms Vision-Pro Pinch-Freeze + rest-zone clutch guard.
                      </p>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300 sm:grid-cols-4">
                  <div className="rounded-xl border border-white/10 bg-[#040912] p-2.5">
                    <div className="font-bold text-cyan-300">☝ Point + 🤏 Pinch</div>
                    <div className="text-slate-400">Air-mouse move, tap click, double-pinch, hold drag</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#040912] p-2.5">
                    <div className="font-bold text-cyan-300">✌ Peace / ✋ Flick</div>
                    <div className="text-slate-400">Peace drifts scroll; palm flicks WS / Max / Min</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#040912] p-2.5">
                    <div className="font-bold text-violet-300">💍 Ring Pinch / ✊ Fist</div>
                    <div className="text-slate-400">Ring pinch draws $1 Air-Runes; fist flicks Stratagems</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#040912] p-2.5">
                    <div className="font-bold text-emerald-300">🤙 Shaka / 🤏🤏 Spread</div>
                    <div className="text-slate-400">Shaka triggers Aither Voice; 2-hand pinch resizes</div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'macros' && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {AUTOMATION_MACROS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onExecuteAction(m.localAction)
                      void sendLocalXrMacro(m.id)
                      notify(`${m.icon} ${m.label}`)
                    }}
                    className="flex flex-col items-start gap-1.5 rounded-xl border border-cyan-400/30 bg-[#040912] p-3.5 text-left transition hover:border-cyan-400 hover:bg-cyan-500/10"
                  >
                    <span className="text-sm font-extrabold text-white">{m.icon} {m.label}</span>
                    <span className="text-xs leading-5 text-slate-400">{m.desc}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Footer: Agent-Do / Type to PC */}
          <div className="flex flex-wrap items-center gap-2 border-t border-cyan-400/30 bg-[#02060E] px-4 py-2.5">
            <Cpu className="h-4 w-4 text-cyan-300" />
            <input
              type="text"
              value={agentPrompt}
              onChange={(e) => setAgentPrompt(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') dispatchAgentBar(false) }}
              placeholder="Ask Aither Agent-Do to run on your desktop, or prefix /type to type to cursor…"
              className="min-h-[40px] flex-1 rounded-xl border border-cyan-400/40 bg-black px-3.5 text-xs text-white outline-none focus:border-cyan-300"
            />
            <button
              type="button"
              onClick={() => dispatchAgentBar(false)}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-cyan-400/60 bg-cyan-500/20 px-4 text-xs font-bold text-cyan-200"
            >
              <Send className="h-3.5 w-3.5" /> Agent Do
            </button>
            <button
              type="button"
              onClick={() => dispatchAgentBar(true)}
              className="min-h-[40px] rounded-xl border border-white/20 bg-black px-3.5 text-xs font-bold text-slate-200"
            >
              ⌨ Type
            </button>
            <span className="flex items-center gap-1 font-mono text-[11px] text-cyan-300">
              <Crosshair className="h-3 w-3" /> {toast}
            </span>
          </div>
        </div>
      )}
    </>
  )
}
