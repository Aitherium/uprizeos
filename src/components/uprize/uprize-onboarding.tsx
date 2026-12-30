'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS ORIENTATION, SELF-SERVICE DOWNLOAD & OCCUPYSAAS DEV ONBOARDING

   Four built-in self-service tabs inside one clean Obsidian overlay (works on
   both desktop and mobile):
     1. Orientation Tour  — 5-step interactive walkthrough with live "Try It"
        buttons (spawns real A2UI apps, opens Terminal/Earth/Agents, tracks progress)
     2. Download & Run    — Auto-detects Linux / macOS / Windows / Docker with
        1-click copy + direct script download (`/api/uprize/bootstrap`)
     3. OccupySaaS Devs   — Zero-copy-paste RFC 8628 device-flow connect into
        `ws_occupysaas` (`tnt_occupysaas`), track selector (`Core OS`,
        `ZeroAuthy`, `SalesCompel`, `AI Agent Packs`), personalized bootstrap
        script, GitHub org + Discord + Workspace links
     4. Controls & Keys   — Desktop chords, F1–F10, 3-finger swipe & mobile taps
   ═══════════════════════════════════════════════════════════════════════════ */

import { useEffect, useMemo, useState } from 'react'
import {
  Bot,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  Keyboard,
  Mic,
  Play,
  Rocket,
  Server,
  Sparkles,
  Terminal,
  Users,
  X,
} from 'lucide-react'
import { buildClientBootstrapScript, isStaticOnlyHost } from './static-client-fallback'

export type OnboardingTab = 'demo' | 'tour' | 'download' | 'occupysaas' | 'urbot' | 'controls'
type TargetOs = 'linux' | 'macos' | 'windows' | 'docker'
type DevTrack = 'core' | 'zeroauthy' | 'salescompel' | 'agents'

const PROGRESS_KEY = 'uprizeos:onboarding-progress:v1'
const PROFILE_KEY = 'uprizeos:occupysaas-dev-profile:v1'

interface DevProfile {
  github: string
  track: DevTrack
  connected: boolean
}

export interface UprizeOnboardingModalProps {
  open: boolean
  initialTab?: OnboardingTab
  accentHex: string
  onClose: () => void
  onTryGenerateApp: (prompt: string, verb?: string) => void
  onTryOpenTerminal: () => void
  onTryOpenEarth: () => void
  onTryOpenAgents: () => void
  onTryVoice: () => void
  onTryOpenRadial: () => void
  onTryOpenWorkOs?: () => void
  onTryOpenCrm?: () => void
  onTryOpenBackends?: () => void
  onTryToggleXr?: () => void
  onTryOpenServerManager?: () => void
  onTryOpenServerOobe?: () => void
}

function detectClientOs(): TargetOs {
  if (typeof navigator === 'undefined') return 'linux'
  const ua = navigator.userAgent.toLowerCase()
  if (ua.includes('win')) return 'windows'
  if (
    ua.includes('mac') &&
    !ua.includes('iphone') &&
    !ua.includes('ipad') &&
    !(typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1)
  ) {
    return 'macos'
  }
  return 'linux'
}

export function UprizeOnboardingModal({
  open,
  initialTab = 'tour',
  accentHex,
  onClose,
  onTryGenerateApp,
  onTryOpenTerminal,
  onTryOpenEarth,
  onTryOpenAgents,
  onTryVoice,
  onTryOpenRadial,
  onTryOpenWorkOs,
  onTryOpenCrm,
  onTryOpenBackends,
  onTryToggleXr,
  onTryOpenServerManager,
  onTryOpenServerOobe,
}: UprizeOnboardingModalProps) {
  const [tab, setTab] = useState<OnboardingTab>(initialTab)
  const [targetOs, setTargetOs] = useState<TargetOs>('linux')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [completedSteps, setCompletedSteps] = useState<string[]>([])
  const [profile, setProfile] = useState<DevProfile>({
    github: '',
    track: 'core',
    connected: false,
  })

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab, open])

  useEffect(() => {
    setTargetOs(detectClientOs())
    try {
      const p = window.localStorage.getItem(PROGRESS_KEY)
      if (p) {
        const parsed = JSON.parse(p)
        if (Array.isArray(parsed)) setCompletedSteps(parsed)
      }
      const d = window.localStorage.getItem(PROFILE_KEY)
      if (d) {
        const parsed = JSON.parse(d) as Partial<DevProfile>
        setProfile((cur) => ({
          github: typeof parsed.github === 'string' ? parsed.github : cur.github,
          track: (parsed.track as DevTrack) || cur.track,
          connected: Boolean(parsed.connected),
        }))
      }
    } catch {
      /* ignore */
    }
  }, [])

  const markStep = (stepId: string) => {
    setCompletedSteps((prev) => {
      if (prev.includes(stepId)) return prev
      const next = [...prev, stepId]
      try { window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(next)) } catch { /* ignore */ }
      return next
    })
  }

  const updateProfile = (patch: Partial<DevProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch }
      try { window.localStorage.setItem(PROFILE_KEY, JSON.stringify(next)) } catch { /* ignore */ }
      return next
    })
  }

  const copyText = (id: string, text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text)
      } else {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
    } catch {
      /* ignore */
    }
    setCopiedId(id)
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800)
  }

  const staticOnly = isStaticOnlyHost()
  const staticSiteOrigin = 'https://uprize.aitherium.com'
  const origin =
    typeof window !== 'undefined'
      ? staticOnly
        ? staticSiteOrigin
        : window.location.origin
      : staticSiteOrigin

  const cleanGhHandle = profile.github
    .trim()
    .replace(/^@/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 39)

  const handleDownloadScript = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!staticOnly) return
    e.preventDefault()
    const content = buildClientBootstrapScript(
      targetOs === 'docker' ? 'linux' : targetOs,
      'ws_occupysaas',
      profile.track,
      cleanGhHandle,
    )
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = targetOs === 'windows' ? 'install-uprizeos.ps1' : 'install-uprizeos.sh'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const bootstrapParams = useMemo(() => {
    const q = new URLSearchParams({
      os: targetOs === 'docker' ? 'linux' : targetOs,
      workspace: 'ws_occupysaas',
      track: profile.track,
    })
    if (cleanGhHandle) q.set('github', cleanGhHandle)
    return q.toString()
  }, [cleanGhHandle, profile.track, targetOs])

  const installCommand = useMemo(() => {
    if (targetOs === 'windows') {
      if (staticOnly) {
        return `irm "${staticSiteOrigin}/install.ps1" | iex`
      }
      return `irm "${origin}/api/uprize/bootstrap?${bootstrapParams}" | iex`
    }
    if (targetOs === 'docker') {
      return `git clone https://github.com/Aitherium/uprizeos.git && cd uprizeos && docker compose up --build`
    }
    if (staticOnly) {
      return `curl -fsSL "${staticSiteOrigin}/install.sh" | sh`
    }
    return `curl -fsSL "${origin}/api/uprize/bootstrap?${bootstrapParams}" | sh`
  }, [bootstrapParams, origin, staticOnly, targetOs])

  const occupysaasConnectCmd = useMemo(() => {
    const repoMap: Record<DevTrack, string> = {
      core: 'occupysaas/website + occupysaas/zeroauthy',
      zeroauthy: 'occupysaas/zeroauthy (Go OIDC/Auth)',
      salescompel: 'occupysaas/salescompel (Go CRM)',
      agents: 'uprize.os-agent + Hermes × Fusion ($0 local)',
    }
    let installLine: string
    if (staticOnly) {
      if (targetOs === 'windows') {
        const envParts: string[] = []
        if (profile.track !== 'core') envParts.push(`$env:TRACK="${profile.track}"`)
        if (cleanGhHandle) envParts.push(`$env:GH_HANDLE="${cleanGhHandle}"`)
        installLine =
          envParts.length > 0
            ? `${envParts.join('; ')}; irm "${staticSiteOrigin}/install.ps1" | iex`
            : `irm "${staticSiteOrigin}/install.ps1" | iex`
      } else {
        const envParts: string[] = []
        if (profile.track !== 'core') envParts.push(`TRACK=${profile.track}`)
        if (cleanGhHandle) envParts.push(`GH_HANDLE=${cleanGhHandle}`)
        installLine =
          envParts.length > 0
            ? `curl -fsSL "${staticSiteOrigin}/install.sh" | ${envParts.join(' ')} sh`
            : `curl -fsSL "${staticSiteOrigin}/install.sh" | sh`
      }
    } else {
      installLine =
        targetOs === 'windows'
          ? `irm "${origin}/api/uprize/bootstrap?${bootstrapParams}" | iex`
          : `curl -fsSL "${origin}/api/uprize/bootstrap?${bootstrapParams}" | sh`
    }
    return [
      `# OccupySaaS Dev Track: ${repoMap[profile.track]}`,
      installLine,
      `adk login --host https://occupysaas.aitherium.com --workspace ws_occupysaas`,
      `adk pack subscribe uprize.os-agent && python3 -m adk.packs.hermes.integrate --orchestrator`,
    ].join('\n')
  }, [bootstrapParams, cleanGhHandle, origin, profile.track, staticOnly, targetOs])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, open])

  if (!open) return null

  const tourSteps = [
    {
      id: 'step_ai_app',
      num: '01',
      title: 'Speak or Type Any App Into Existence',
      desc: 'UprizeOS ships only simple OS basics — everything else is generated live as an interactive A2UI v0.9 window with sliders, forms, and F1–F10 buttons.',
      cta: 'Try: Generate Budget App',
      icon: Sparkles,
      onRun: () => {
        markStep('step_ai_app')
        onClose()
        onTryGenerateApp('Build a personal budget and 12-month runway calculator', 'finance')
      },
    },
    {
      id: 'step_basics',
      num: '02',
      title: 'Native OS Fundamentals (Zero Bloat)',
      desc: 'Open clean Browser, Terminal, Files, and Settings windows anytime from the top Waybar, Radial Menu, or by typing/speaking "open terminal".',
      cta: 'Try: Open Terminal',
      icon: Terminal,
      onRun: () => {
        markStep('step_basics')
        onClose()
        onTryOpenTerminal()
      },
    },
    {
      id: 'step_spatial',
      num: '03',
      title: 'Explore Planet Earth & Live Agents Working',
      desc: 'Spin the interactive 3D Earth globe to inspect live global signals, or jump to Workspace 2 to watch agents executing live work beads.',
      cta: 'Try: Enlarge Planet Earth',
      icon: Globe2,
      onRun: () => {
        markStep('step_spatial')
        onClose()
        onTryOpenEarth()
      },
    },
    {
      id: 'step_voice_radial',
      num: '04',
      title: 'Drive Everything Hands-Free (Voice + Radial)',
      desc: 'Tap Voice (Alt+V) to issue commands or create apps out loud, or open the concentric Radial Menu (Alt+Space) to drill into any ring without hunting menus.',
      cta: 'Try: Open Radial Menu',
      icon: Compass,
      onRun: () => {
        markStep('step_voice_radial')
        onClose()
        onTryOpenRadial()
      },
    },
    {
      id: 'step_occupysaas',
      num: '05',
      title: 'Download Locally & Connect OccupySaaS Workspace',
      desc: 'Run UprizeOS on your own hardware and connect to ws_occupysaas (ZeroAuthy, SalesCompel, and the uprize.os-agent Hermes × Fusion pack) via device-flow auth.',
      cta: 'Go to OccupySaaS Connect →',
      icon: Users,
      onRun: () => {
        markStep('step_occupysaas')
        setTab('occupysaas')
      },
    },
  ]

  const doneCount = completedSteps.length

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[70] flex items-center justify-center bg-[#020409]/82 p-3 backdrop-blur-xl sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-[820px] flex-col overflow-hidden rounded-3xl border border-white/[0.12] bg-[#070B13]/96 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#0A101C] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl border text-sm font-bold"
              style={{
                borderColor: `${accentHex}55`,
                backgroundColor: `${accentHex}18`,
                color: accentHex,
              }}
            >
              ▲
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-white">UprizeOS — Tier 3 Business Server OS</h2>
                <span className="hidden rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] text-emerald-300 sm:inline">
                  {doneCount}/5 Tour
                </span>
              </div>
              <p className="font-mono text-[10px] text-slate-400">
                Server Manager · Pure Apache-2.0 ZeroAuthy DC · OccupySaaS Suite · Caddy Ingress · Optional FAIRIES GPU Cluster Uplink
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close onboarding"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.10] text-slate-400 hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs (Mobile Scrollable) */}
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/[0.07] bg-black/35 px-3 py-2 font-mono text-[11px] sm:px-5">
          {([
            { id: 'demo' as OnboardingTab, label: 'Enterprise Demo', icon: Play },
            { id: 'tour' as OnboardingTab, label: 'Orientation', icon: Rocket },
            { id: 'download' as OnboardingTab, label: 'Download & Run', icon: Download },
            { id: 'occupysaas' as OnboardingTab, label: 'OccupySaaS Devs', icon: Users },
            { id: 'urbot' as OnboardingTab, label: 'urbot Discord', icon: Bot },
            { id: 'controls' as OnboardingTab, label: 'Controls', icon: Keyboard },
          ]).map((t) => {
            const Icon = t.icon
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 transition ${
                  active
                    ? 'bg-white/[0.12] font-semibold text-white'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
                }`}
                style={active ? { boxShadow: `inset 0 0 0 1px ${accentHex}66` } : undefined}
              >
                <Icon className="h-3.5 w-3.5" style={{ color: active ? accentHex : undefined }} />
                <span>{t.label}</span>
              </button>
            )
          })}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {/* TAB 0: 60s ENTERPRISE & SMB FLAGSHIP DEMO */}
          {tab === 'demo' && (
            <div className="space-y-3" data-uprize-enterprise-demo="true">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-500/8 px-4 py-3">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Tier 3 · UprizeOS Business Server OS — 60-Second Flagship Flow
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-300">
                    Sovereign Business Server OS (Server Core + Desktop Experience) with optional uplink to <strong>Tier 4 · FAIRIES AI Supercomputer &amp; GPU Cluster OS</strong>:
                  </div>
                </div>
                {onTryOpenServerOobe && (
                  <button
                    type="button"
                    data-onboarding-open-server-oobe="true"
                    onClick={() => {
                      onClose()
                      onTryOpenServerOobe()
                    }}
                    className="flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-emerald-100 hover:bg-emerald-500/30"
                  >
                    <Server className="h-3.5 w-3.5" />
                    <span>Launch 4-Step Server OOBE</span>
                  </button>
                )}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {onTryOpenServerManager && (
                  <button
                    type="button"
                    onClick={() => { onClose(); onTryOpenServerManager() }}
                    className="flex flex-col items-start gap-1 rounded-2xl border border-emerald-400/45 bg-emerald-500/[0.06] p-3.5 text-left transition hover:border-emerald-400/75 hover:bg-emerald-500/15 sm:col-span-2"
                  >
                    <span className="font-mono text-[10px] text-emerald-300">00 · UPRIZEOS SERVER MANAGER (ROLES · SOLUTIONS · BLUEPRINTS)</span>
                    <span className="text-xs font-semibold text-white">Unified Server Manager, 1-Code Workstation Join &amp; Split-Horizon Caddy Ingress</span>
                    <span className="text-[11px] text-slate-300">Add 9 Core Roles (incl. awpatch WSUS), 11 Business Solutions, or 4 1-Click Blueprints with mandatory live Dry-Run Plan previews ($0/seat Free Core).</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { onClose(); onTryOpenWorkOs?.() }}
                  className="flex flex-col items-start gap-1 rounded-2xl border border-emerald-400/30 bg-white/[0.03] p-3.5 text-left transition hover:border-emerald-400/60 hover:bg-emerald-500/10"
                >
                  <span className="font-mono text-[10px] text-emerald-300">01 · ZEROAUTHY DC &amp; AITHERIDENTITY TRUST</span>
                  <span className="text-xs font-semibold text-white">Enterprise Identity, AuthKit &amp; Radar</span>
                  <span className="text-[11px] text-slate-400">Pure Apache-2.0 ZeroAuthy DC, MFA/Passkeys, SCIM/awiam, Vault &amp; SIEM audit.</span>
                </button>
                <button
                  type="button"
                  onClick={() => { onClose(); onTryOpenCrm?.() }}
                  className="flex flex-col items-start gap-1 rounded-2xl border border-sky-400/30 bg-white/[0.03] p-3.5 text-left transition hover:border-sky-400/60 hover:bg-sky-500/10"
                >
                  <span className="font-mono text-[10px] text-sky-300">02 · REVENUE &amp; OPS</span>
                  <span className="text-xs font-semibold text-white">SalesCompel Sovereign CRM</span>
                  <span className="text-[11px] text-slate-400">Inspect live 5-stage pipeline, accounts, and deal telemetry without SaaS lock-in.</span>
                </button>
                <button
                  type="button"
                  onClick={() => { onClose(); onTryOpenBackends?.() }}
                  className="flex flex-col items-start gap-1 rounded-2xl border border-amber-400/30 bg-white/[0.03] p-3.5 text-left transition hover:border-amber-400/60 hover:bg-amber-500/10"
                >
                  <span className="font-mono text-[10px] text-amber-300">03 · SOVEREIGN ROUTING</span>
                  <span className="text-xs font-semibold text-white">Local ($0) / Hybrid / BYOK Backends</span>
                  <span className="text-[11px] text-slate-400">Inspect live GPU VRAM, slot budgets, and tenant-policy cloud escalation guardrails.</span>
                </button>
                <button
                  type="button"
                  onClick={() => { onClose(); onTryToggleXr?.() }}
                  className="flex flex-col items-start gap-1 rounded-2xl border border-violet-400/30 bg-white/[0.03] p-3.5 text-left transition hover:border-violet-400/60 hover:bg-violet-500/10"
                >
                  <span className="font-mono text-[10px] text-violet-300">04 · SPATIAL XR &amp; A2UI</span>
                  <span className="text-xs font-semibold text-white">Spatial XR Command Deck</span>
                  <span className="text-[11px] text-slate-400">Open XREAL OLED Glass mode, 70° FOV window arc, and live A2UI v0.9 app projection.</span>
                </button>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-black/30 px-3.5 py-2.5 font-mono text-[10.5px] text-slate-400">
                4-Tier OS Ladder: <span className="text-amber-300">✿ HomeOS</span> → <span className="text-sky-300">◈ AitherOS</span> → <span className="text-emerald-300 font-semibold">▲ UprizeOS Business Server (Active)</span> → <span className="text-amber-200">✦ FAIRIES AI Supercomputer &amp; GPU Cluster</span>
              </div>
            </div>
          )}

          {/* TAB 1: INTERACTIVE ORIENTATION */}
          {tab === 'tour' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-500/8 px-4 py-3">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Welcome to UprizeOS — your AI-native spatial desktop
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-300">
                    Click any step below to test it live right now, or jump straight to Download / OccupySaaS Connect.
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => { onClose(); onTryVoice() }}
                    className="flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    <Mic className="h-3 w-3" />
                    <span>Test Voice</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { onClose(); onTryOpenAgents() }}
                    className="rounded-xl border border-white/[0.12] bg-white/[0.05] px-2.5 py-1.5 font-mono text-[10px] text-slate-200 hover:bg-white/[0.10]"
                  >
                    Agents Live
                  </button>
                </div>
              </div>

              <div className="grid gap-2.5">
                {tourSteps.map((s) => {
                  const Icon = s.icon
                  const done = completedSteps.includes(s.id)
                  return (
                    <div
                      key={s.id}
                      className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center ${
                        done
                          ? 'border-emerald-400/35 bg-emerald-500/[0.07]'
                          : 'border-white/[0.08] bg-black/35'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.10] bg-white/[0.04]">
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          ) : (
                            <Icon className="h-4 w-4" style={{ color: accentHex }} />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-slate-500">{s.num}</span>
                            <span className="text-xs font-semibold text-white">{s.title}</span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{s.desc}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={s.onRun}
                        className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-2 font-mono text-[11px] font-semibold text-slate-950 transition hover:brightness-110"
                        style={{ backgroundColor: accentHex }}
                      >
                        <Play className="h-3 w-3" />
                        <span>{s.cta}</span>
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* TAB 2: SELF-SERVICE DOWNLOAD & RUN LOCALLY */}
          {tab === 'download' && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  1. Choose Your Platform
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {([
                    { id: 'linux' as TargetOs, label: 'Linux / WSL2', sub: 'curl | sh' },
                    { id: 'macos' as TargetOs, label: 'macOS', sub: 'Apple Silicon / Intel' },
                    { id: 'windows' as TargetOs, label: 'Windows', sub: 'PowerShell' },
                    { id: 'docker' as TargetOs, label: 'Container', sub: 'Docker / Podman' },
                  ]).map((os) => (
                    <button
                      key={os.id}
                      type="button"
                      onClick={() => setTargetOs(os.id)}
                      className={`rounded-2xl border p-3 text-left transition ${
                        targetOs === os.id
                          ? 'border-emerald-400/60 bg-emerald-500/15 text-white'
                          : 'border-white/[0.08] bg-black/40 text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <div className="text-xs font-semibold">{os.label}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-400">{os.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.10] bg-black/50 p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                    2. One-Line Self-Service Install
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyText('dl_cmd', installCommand)}
                      className="flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.06] px-2.5 py-1 font-mono text-[10px] text-white hover:bg-white/[0.12]"
                    >
                      {copiedId === 'dl_cmd' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === 'dl_cmd' ? 'Copied' : 'Copy'}</span>
                    </button>
                    {targetOs !== 'docker' && (
                      <a
                        href={
                          staticOnly
                            ? targetOs === 'windows'
                              ? `${staticSiteOrigin}/install.ps1`
                              : `${staticSiteOrigin}/install.sh`
                            : `/api/uprize/bootstrap?${bootstrapParams}&download=1`
                        }
                        download={targetOs === 'windows' ? 'uprizeos-setup.ps1' : 'uprizeos-setup.sh'}
                        onClick={handleDownloadScript}
                        className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-950"
                        style={{ backgroundColor: accentHex }}
                      >
                        <Download className="h-3 w-3" />
                        <span>Download Script</span>
                      </a>
                    )}
                  </div>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-white/[0.06] bg-[#04070D] p-3 font-mono text-[11px] text-emerald-200">
                  {installCommand}
                </pre>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/[0.08] bg-black/35 p-3">
                  <div className="font-mono text-[10px] font-semibold text-sky-300">LIGHTWEIGHT / LAPTOP</div>
                  <div className="mt-1 text-[11px] text-slate-300">
                    Runs on any laptop or older PC (8 GB RAM) paired with BYOK or shared team inference.
                  </div>
                </div>
                <div className="rounded-2xl border border-white/[0.08] bg-black/35 p-3">
                  <div className="font-mono text-[10px] font-semibold text-emerald-300">SOVEREIGN LOCAL ($0)</div>
                  <div className="mt-1 text-[11px] text-slate-300">
                    16–128 GB GPU or unified memory runs local models + Hermes × Fusion with zero cloud API spend.
                  </div>
                </div>
                <div className="rounded-2xl border border-white/[0.08] bg-black/35 p-3">
                  <div className="font-mono text-[10px] font-semibold text-amber-300">DEVICE-FLOW AUTH</div>
                  <div className="mt-1 text-[11px] text-slate-300">
                    Zero pasted API tokens in chat or shell history — authenticates cleanly via RFC 8628 browser approval.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: OCCUPYSAAS DEV WORKSPACE CONNECT */}
          {tab === 'occupysaas' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/[0.08] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-white">
                      OccupySaaS Developer Workspace — <span className="font-mono text-emerald-300">ws_occupysaas</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-300">
                      Open-source sovereign replacements for enterprise SaaS (ZeroAuthy, SalesCompel & UprizeOS). Pick your track to generate a ready-to-run setup block.
                    </p>
                  </div>
                  <span className="rounded-full border border-white/[0.12] bg-black/40 px-2.5 py-1 font-mono text-[10px] text-slate-300">
                    tenant: tnt_occupysaas
                  </span>
                </div>
              </div>

              {/* Developer Track & Handle */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase text-slate-400">Your GitHub Handle (optional)</span>
                  <input
                    value={profile.github}
                    onChange={(e) => updateProfile({ github: e.target.value })}
                    placeholder="e.g. thomasmeadows"
                    className="w-full rounded-xl border border-white/[0.10] bg-black/50 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
                  />
                </label>

                <div className="space-y-1">
                  <span className="font-mono text-[10px] uppercase text-slate-400">Dev Track</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {([
                      { id: 'core' as DevTrack, label: 'Core OS / Web' },
                      { id: 'zeroauthy' as DevTrack, label: 'ZeroAuthy (Go)' },
                      { id: 'salescompel' as DevTrack, label: 'SalesCompel' },
                      { id: 'agents' as DevTrack, label: 'AI Agent Packs' },
                    ]).map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => updateProfile({ track: tr.id })}
                        className={`rounded-xl border px-2.5 py-1.5 font-mono text-[10px] transition ${
                          profile.track === tr.id
                            ? 'border-emerald-400/60 bg-emerald-500/15 font-semibold text-white'
                            : 'border-white/[0.08] bg-black/40 text-slate-400 hover:text-white'
                        }`}
                      >
                        {tr.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Personalized Connect Command Block */}
              <div className="rounded-2xl border border-white/[0.10] bg-black/50 p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                    Connect Local Machine → ws_occupysaas
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      copyText('occ_cmd', occupysaasConnectCmd)
                      updateProfile({ connected: true })
                    }}
                    className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-950"
                    style={{ backgroundColor: accentHex }}
                  >
                    {copiedId === 'occ_cmd' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedId === 'occ_cmd' ? 'Copied Setup' : 'Copy All Commands'}</span>
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-white/[0.06] bg-[#04070D] p-3 font-mono text-[11px] leading-relaxed text-emerald-200">
                  {occupysaasConnectCmd}
                </pre>
              </div>

              {/* Quick Links for OccupySaaS Devs */}
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <a
                  href="https://github.com/Aitherium/uprizeos"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-2xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-white hover:border-emerald-400/60 hover:bg-emerald-500/20"
                >
                  <span>UprizeOS Repo (Apache-2.0)</span>
                  <ExternalLink className="h-3.5 w-3.5 text-emerald-300" />
                </a>
                <a
                  href="https://occupysaas.aitherium.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-2xl border border-white/[0.10] bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-white hover:border-emerald-400/50 hover:bg-emerald-500/10"
                >
                  <span>OccupySaaS Workspace</span>
                  <ExternalLink className="h-3.5 w-3.5 text-emerald-400" />
                </a>
                <a
                  href="https://github.com/occupysaas"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-2xl border border-white/[0.10] bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-white hover:border-sky-400/50 hover:bg-sky-500/10"
                >
                  <span>GitHub · occupysaas</span>
                  <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
                </a>
                <a
                  href="https://discord.gg/zSvECrMjE"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-2xl border border-white/[0.10] bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-white hover:border-violet-400/50 hover:bg-violet-500/10"
                >
                  <span>OccupySaaS Discord</span>
                  <ExternalLink className="h-3.5 w-3.5 text-violet-400" />
                </a>
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-black/30 px-3.5 py-2.5 font-mono text-[10px] text-slate-400">
                Tip: To claim an open contribution issue, comment <span className="text-white">&quot;claiming&quot;</span> on any GitHub issue labeled <span className="text-emerald-300">path</span> in <span className="text-white">occupysaas/zeroauthy</span> or <span className="text-white">occupysaas/salescompel</span> — or run <span className="text-emerald-300">/uprize claim</span> with <span className="text-white">urbot</span> in Discord.
              </div>
            </div>
          )}

          {/* TAB 4: URBOT — BUILT-IN DISCORD COMPANION */}
          {tab === 'urbot' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/8 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Bot className="h-4 w-4 text-emerald-300" />
                      <span>urbot — OccupySaaS × UprizeOS Discord Bot</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      Built straight into UprizeOS (Apache-2.0): onboard new devs, check live workspace health, compile dynamic A2UI apps, claim GitHub issues, and dispatch local sovereign builds directly from Discord.
                    </p>
                  </div>
                  <span className="rounded-full border border-emerald-400/35 bg-black/40 px-2.5 py-1 font-mono text-[10px] text-emerald-300">
                    /uprize · Apache-2.0
                  </span>
                </div>
              </div>

              {/* Slash command table */}
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  ['/uprize onboard [track] [github]', 'Generates your personalized Linux/macOS/Windows/Docker setup & ws_occupysaas connect commands'],
                  ['/uprize status', 'Live probes occupysaas.aitherium.com, uprize.aitherium.com & Aitherium/uprizeos'],
                  ['/uprize build-ui <prompt>', 'Compiles a live A2UI v0.9 app window with F1–F10 hotkeys & returns a launch link'],
                  ['/uprize claim <issue_url>', 'Records your claim on an OccupySaaS or Aitherium/uprizeos GitHub issue'],
                  ['/uprize dispatch <repo> <task>', 'Maintainer/operator-gated sovereign $0 local build dispatch'],
                ].map(([cmd, desc]) => (
                  <div key={cmd} className="rounded-2xl border border-white/[0.08] bg-black/40 p-3">
                    <div className="font-mono text-[11px] font-semibold text-emerald-300">{cmd}</div>
                    <div className="mt-1 text-[11px] leading-relaxed text-slate-300">{desc}</div>
                  </div>
                ))}
              </div>

              {/* Self-host urbot directly from UprizeOS */}
              <div className="rounded-2xl border border-white/[0.10] bg-black/50 p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-sky-300">
                    Self-Host urbot With UprizeOS (Docker Compose)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        'urbot_docker',
                        'git clone https://github.com/Aitherium/uprizeos.git && cd uprizeos\nDISCORD_BOT_TOKEN=<your-bot-token> docker compose --profile bot up --build -d',
                      )
                    }
                    className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-950"
                    style={{ backgroundColor: accentHex }}
                  >
                    {copiedId === 'urbot_docker' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedId === 'urbot_docker' ? 'Copied' : 'Copy Command'}</span>
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-white/[0.06] bg-[#04070D] p-3 font-mono text-[11px] leading-relaxed text-sky-200">
{`git clone https://github.com/Aitherium/uprizeos.git && cd uprizeos
DISCORD_BOT_TOKEN=<your-bot-token> docker compose --profile bot up --build -d`}
                </pre>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onTryGenerateApp('Open urbot OccupySaaS Discord mission console with onboarding, issue claims, and live workspace health', 'social')
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-950"
                  style={{ backgroundColor: accentHex }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Spawn urbot Live Console Window</span>
                </button>
                <a
                  href="https://github.com/Aitherium/uprizeos/tree/main/urbot"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-white hover:border-emerald-400/50"
                >
                  <span>urbot Source (Apache-2.0)</span>
                  <ExternalLink className="h-3.5 w-3.5 text-emerald-300" />
                </a>
                <a
                  href="https://discord.gg/zSvECrMjE"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-white hover:border-violet-400/50"
                >
                  <span>OccupySaaS Discord</span>
                  <ExternalLink className="h-3.5 w-3.5 text-violet-300" />
                </a>
              </div>
            </div>
          )}

          {/* TAB 5: CONTROLS & SHORTCUTS */}
          {tab === 'controls' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 rounded-2xl border border-white/[0.08] bg-black/35 p-3.5">
                <div className="mb-2 font-mono text-[10px] font-semibold uppercase text-emerald-300">
                  Keyboard + Voice (Desktop)
                </div>
                {[
                  ['Alt + V', 'Push-to-talk voice command or app generator'],
                  ['Alt + Space / Q', 'Open Concentric 2-Tier Radial Quick Menu'],
                  ['Alt + R', 'Open 3D Spatial Rolodex'],
                  ['Alt + C', 'Toggle native Copilot Side Rail'],
                  ['Alt + 1..4', 'Switch Workspaces (Swarm · Agents · Earth · AI Apps)'],
                  ['Alt + O', 'Open this Orientation & OccupySaaS Setup'],
                  ['F1 – F10', 'Trigger focused AI app buttons or ring actions'],
                  ['[ / ] · PgUp/Dn', 'Flip Adaptive Action Bar horizontally / vertically'],
                  ['Alt + D / Alt + W', 'Show Desktop / Close active window'],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-2 border-b border-white/[0.05] py-1 text-[11px]">
                    <kbd className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] text-white">{k}</kbd>
                    <span className="text-right text-slate-400">{v}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 rounded-2xl border border-white/[0.08] bg-black/35 p-3.5">
                <div className="mb-2 font-mono text-[10px] font-semibold uppercase text-sky-300">
                  Mobile & Trackpad
                </div>
                {[
                  ['Swipe Top Strip', 'Pick any of the 11 human activity verbs on phone'],
                  ['Bottom Dock', 'Radial · Voice · Apps · Planet Earth · Setup'],
                  ['Tap Any Card', 'Spawns a full-screen interactive AI app window'],
                  ['3-Finger Swipe', 'Switch desktops cleanly (native Linux shell)'],
                  ['2-Finger Swipe', 'Native in-app scroll & browser back/forward'],
                  ['Drag Planet Earth', 'Spin 3D globe · tap to enlarge & inspect signals'],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-2 border-b border-white/[0.05] py-1 text-[11px]">
                    <span className="font-mono text-[10px] text-white">{k}</span>
                    <span className="text-right text-slate-400">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default UprizeOnboardingModal
