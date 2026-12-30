'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS / AITHEROS / HOMEOS / FAIRIES — TIER-ISOLATED ORIENTATION & SETUP

   Strictly scoped to the active OS tier (`hearth` | `aitheros` | `uprizeos` | `fairies`)
   so HomeOS, AitherOS, UprizeOS, and FAIRIES never cross-bleed copy or controls.
   Zero green/emerald/teal CTAs — Obsidian + Electric Blue (#38BDF8) + Platinum.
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
export type OnboardingOsTier = 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'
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
  activeOsTier?: OnboardingOsTier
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
  activeOsTier = 'uprizeos',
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
  const allowedTabs = useMemo<OnboardingTab[]>(() => {
    if (activeOsTier === 'uprizeos') return ['demo', 'tour', 'download', 'occupysaas', 'controls']
    return ['tour', 'download', 'controls']
  }, [activeOsTier])

  const [tab, setTab] = useState<OnboardingTab>(() =>
    allowedTabs.includes(initialTab) ? initialTab : allowedTabs[0],
  )
  const [targetOs, setTargetOs] = useState<TargetOs>('linux')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [completedSteps, setCompletedSteps] = useState<string[]>([])
  const [profile, setProfile] = useState<DevProfile>({
    github: '',
    track: 'core',
    connected: false,
  })

  useEffect(() => {
    setTab(allowedTabs.includes(initialTab) ? initialTab : allowedTabs[0])
  }, [allowedTabs, initialTab, open])

  useEffect(() => {
    setTargetOs(detectClientOs())
    try {
      const rawSteps = window.localStorage.getItem(PROGRESS_KEY)
      if (rawSteps) {
        const parsed = JSON.parse(rawSteps)
        if (Array.isArray(parsed)) setCompletedSteps(parsed)
      }
      const rawProf = window.localStorage.getItem(PROFILE_KEY)
      if (rawProf) {
        const parsed = JSON.parse(rawProf) as Partial<DevProfile>
        setProfile({
          github: String(parsed.github || ''),
          track: (parsed.track as DevTrack) || 'core',
          connected: Boolean(parsed.connected),
        })
      }
    } catch {
      /* ignore */
    }
  }, [])

  const markStep = (id: string) => {
    setCompletedSteps((prev) => {
      if (prev.includes(id)) return prev
      const next = [...prev, id]
      try {
        window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }

  const saveProfile = (next: DevProfile) => {
    setProfile(next)
    try {
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }

  const copyText = (id: string, text: string) => {
    try {
      void navigator.clipboard.writeText(text)
    } catch {
      /* ignore */
    }
    setCopiedId(id)
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800)
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://uprize.aitherium.com'
  const staticOnly = typeof window !== 'undefined' ? isStaticOnlyHost() : true
  const staticSiteOrigin =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname.startsWith('/uprizeos') ? '/uprizeos' : ''}`
      : 'https://uprize.aitherium.com'

  const bootstrapParams = useMemo(() => {
    const p = new URLSearchParams({ os: targetOs })
    if (profile.github.trim()) p.set('github', profile.github.trim().replace(/^@/, ''))
    if (profile.track !== 'core') p.set('track', profile.track)
    return p.toString()
  }, [profile.github, profile.track, targetOs])

  const quickInstallCmd = useMemo(() => {
    if (targetOs === 'windows') {
      if (staticOnly) return `irm "${staticSiteOrigin}/install.ps1" | iex`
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
    if (staticOnly) {
      return targetOs === 'windows'
        ? `irm "${staticSiteOrigin}/install.ps1" | iex; adk login`
        : `curl -fsSL "${staticSiteOrigin}/install.sh" | sh && adk login`
    }
    return `curl -fsSL "${origin}/api/uprize/bootstrap?${bootstrapParams}" | sh && adk login`
  }, [bootstrapParams, origin, staticOnly, staticSiteOrigin, targetOs])

  const downloadBootstrapScript = () => {
    const content = buildClientBootstrapScript(targetOs, activeOsTier === 'uprizeos' ? 'ws_occupysaas' : 'openaw', profile.track, profile.github)
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = targetOs === 'windows' ? 'install-uprizeos.ps1' : 'install-uprizeos.sh'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!open) return null

  const tierMeta: Record<OnboardingOsTier, { glyph: string; title: string; subtitle: string }> = {
    hearth: {
      glyph: '✿',
      title: 'HomeOS — OpenAW Personal',
      subtitle: 'Ask & Live Web Search · Spaces · Feed · Messaging · Files & Local Notes',
    },
    aitheros: {
      glyph: '◈',
      title: 'AitherOS — Developer & Platform OS',
      subtitle: 'OpenAW + Aitherium Platform · awsh Terminal · Repos & PRs · Agents & MCP · Swarms & Build App',
    },
    uprizeos: {
      glyph: '▲',
      title: 'UprizeOS — Business & Enterprise Hydra OS',
      subtitle: '10-Headed OccupySaaS Hydra · Autonomous Ops Morning Brief · 4 Sovereign Roles · Server Manager',
    },
    fairies: {
      glyph: '✦',
      title: 'FAIRIES — THE Spatial OS & GPU Cluster',
      subtitle: '1M WebGL2 Particles · Planet Earth · Spatial Clusters · awboot PXE · awzeal-3fs · a30.sh',
    },
  }
  const meta = tierMeta[activeOsTier]

  const tourSteps =
    activeOsTier === 'hearth'
      ? [
          {
            id: 'step_home_ask',
            num: '01',
            title: 'Ask & Live Web Search',
            desc: 'Search the live web and ask questions directly in your Hearth personal space.',
            cta: 'Try: Live Web Search',
            icon: Sparkles,
            onRun: () => {
              markStep('step_home_ask')
              onClose()
              onTryGenerateApp('Summarize today top technology releases with live web citations', 'research')
            },
          },
          {
            id: 'step_home_notes',
            num: '02',
            title: 'Files & Personal Notes',
            desc: 'Open your private local notes and workspace files with zero tracking.',
            cta: 'Try: Open Files',
            icon: Terminal,
            onRun: () => {
              markStep('step_home_notes')
              onClose()
              onTryOpenTerminal()
            },
          },
        ]
      : activeOsTier === 'aitheros'
        ? [
            {
              id: 'step_ai_app',
              num: '01',
              title: 'Generate Live AI App',
              desc: 'Prompt AitherOS to synthesize an interactive A2UI v0.9 workspace with live web search and F1–F10 actions.',
              cta: 'Try: Generate AI Workspace',
              icon: Sparkles,
              onRun: () => {
                markStep('step_ai_app')
                onClose()
                onTryGenerateApp('Build a developer benchmark & live release tracker workspace', 'create')
              },
            },
            {
              id: 'step_basics',
              num: '02',
              title: 'Sovereign Shell (awsh) & Files',
              desc: 'Open native Terminal, Files, Browser, and Settings anytime from the Waybar or Radial Menu.',
              cta: 'Try: Open Terminal',
              icon: Terminal,
              onRun: () => {
                markStep('step_basics')
                onClose()
                onTryOpenTerminal()
              },
            },
            {
              id: 'step_dev_swarms',
              num: '03',
              title: 'Live Agent Swarms & MCP Tools',
              desc: 'Inspect live coding agent swarms executing work beads in Workspace 2 or compose MCP tools directly.',
              cta: 'Try: Open Agent Swarms',
              icon: Bot,
              onRun: () => {
                markStep('step_dev_swarms')
                onClose()
                onTryOpenAgents()
              },
            },
            {
              id: 'step_voice_radial',
              num: '04',
              title: 'Hands-Free Voice & Radial Control',
              desc: 'Use Voice (Alt+V) or the Radial Quick Menu (Alt+Space) to navigate the spatial canvas without menu hunting.',
              cta: 'Try: Open Radial Menu',
              icon: Compass,
              onRun: () => {
                markStep('step_voice_radial')
                onClose()
                onTryOpenRadial()
              },
            },
          ]
        : activeOsTier === 'fairies'
          ? [
              {
                id: 'step_fairies_swarm',
                num: '01',
                title: 'Swarm100K & Cluster Topology',
                desc: 'Inspect live edge compute nodes, latency, and dispatch cluster verification jobs.',
                cta: 'Try: Open Swarm Graph',
                icon: Sparkles,
                onRun: () => {
                  markStep('step_fairies_swarm')
                  onClose()
                  onTryOpenAgents()
                },
              },
              {
                id: 'step_spatial',
                num: '02',
                title: 'Explore Planet Earth & Spatial Clusters',
                desc: 'Spin the 3D Earth globe, interact with the 1M WebGL2 particle canvas, and monitor global cluster telemetry.',
                cta: 'Try: Enlarge Planet Earth',
                icon: Globe2,
                onRun: () => {
                  markStep('step_spatial')
                  onClose()
                  onTryOpenEarth()
                },
              },
              {
                id: 'step_fairies_shell',
                num: '03',
                title: 'Cluster Shell & Backends (a30.sh)',
                desc: 'Configure RTX 5090 + DGX Spark GPU backends and run sovereign cluster commands.',
                cta: 'Try: Open Terminal',
                icon: Terminal,
                onRun: () => {
                  markStep('step_fairies_shell')
                  onClose()
                  onTryOpenTerminal()
                },
              },
            ]
          : [
              {
                id: 'step_biz_brief',
                num: '01',
                title: 'Autonomous Ops Morning Brief',
                desc: 'Review T0 overnight receipts, approve T1 batched actions, and sign off fail-closed T2 Decision Cards.',
                cta: 'Try: Generate Ops Brief',
                icon: Sparkles,
                onRun: () => {
                  markStep('step_biz_brief')
                  onClose()
                  onTryGenerateApp('Generate an executive operations brief across all 10 Hydra business apps', 'finance')
                },
              },
              {
                id: 'step_biz_server',
                num: '02',
                title: 'Server Manager & Sovereign Roles',
                desc: 'Deploy AI Governance, Secure Networking, Secure Storage, and Secure Secrets with awpatch readiness.',
                cta: 'Try: Open Server Manager',
                icon: Server,
                onRun: () => {
                  markStep('step_biz_server')
                  onClose()
                  onTryOpenServerManager?.()
                },
              },
              {
                id: 'step_biz_crm',
                num: '03',
                title: '10-Headed OccupySaaS Hydra',
                desc: 'Launch SalesCompel, Gidora, Servidora, Sophidora, SignXLine, SereneHR, Whisperwell, Greetwell, DataWell, and ZeroAuthy.',
                cta: 'Try: Open SalesCompel',
                icon: Users,
                onRun: () => {
                  markStep('step_biz_crm')
                  onClose()
                  onTryOpenCrm?.()
                },
              },
              {
                id: 'step_biz_voice',
                num: '04',
                title: 'Hydra Radial & Keyboard Control',
                desc: 'Press Alt+Space for the Hydra Radial Menu or F1–F10 for instant business shortcuts.',
                cta: 'Try: Open Radial Menu',
                icon: Compass,
                onRun: () => {
                  markStep('step_biz_voice')
                  onClose()
                  onTryOpenRadial()
                },
              },
            ]

  const doneCount = tourSteps.filter((s) => completedSteps.includes(s.id)).length
  const tabDefs: ReadonlyArray<{ id: OnboardingTab; label: string; icon: typeof Play }> = (
    [
      { id: 'demo' as OnboardingTab, label: 'Business Tour', icon: Play },
      { id: 'tour' as OnboardingTab, label: 'Orientation', icon: Rocket },
      { id: 'download' as OnboardingTab, label: 'Download & Run', icon: Download },
      { id: 'occupysaas' as OnboardingTab, label: 'Hydra Connect', icon: Users },
      { id: 'controls' as OnboardingTab, label: 'Controls', icon: Keyboard },
    ] as const
  ).filter((t) => allowedTabs.includes(t.id))

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[70] flex items-center justify-center bg-[#020409]/82 p-3 backdrop-blur-xl sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-[820px] flex-col overflow-hidden rounded-3xl border border-white/[0.12] bg-[#07080B]/96 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#0C0E14] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl border text-sm font-bold"
              style={{
                borderColor: `${accentHex}55`,
                backgroundColor: `${accentHex}18`,
                color: accentHex,
              }}
            >
              {meta.glyph}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-white">{meta.title}</h2>
                <span className="hidden rounded-full border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 font-mono text-[10px] text-sky-300 sm:inline">
                  {doneCount}/{tourSteps.length} Tour
                </span>
              </div>
              <p className="font-mono text-[10px] text-slate-400">{meta.subtitle}</p>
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

        {/* Navigation Tabs */}
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/[0.07] bg-black/35 px-3 py-2 font-mono text-[11px] sm:px-5">
          {tabDefs.map((t) => {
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
          {tab === 'demo' && activeOsTier === 'uprizeos' && (
            <div className="space-y-3" data-uprize-enterprise-demo="true">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-400/25 bg-sky-500/8 px-4 py-3">
                <div>
                  <div className="text-xs font-semibold text-white">
                    UprizeOS Business &amp; Enterprise — 60-Second Flagship Flow
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-300">
                    10-Headed OccupySaaS Hydra + Autonomous Ops + Sovereign Server Roles:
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
                    className="flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/20 px-3 py-1.5 font-mono text-[10.5px] font-semibold text-sky-100 hover:bg-sky-500/30"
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
                    onClick={() => {
                      onClose()
                      onTryOpenServerManager()
                    }}
                    className="flex flex-col items-start gap-1 rounded-2xl border border-sky-400/45 bg-sky-500/[0.06] p-3.5 text-left transition hover:border-sky-400/75 hover:bg-sky-500/15 sm:col-span-2"
                  >
                    <span className="font-mono text-[10px] text-sky-300">00 · UPRIZEOS SERVER MANAGER</span>
                    <span className="text-xs font-semibold text-white">Server Roles, 1-Click Blueprints &amp; awpatch</span>
                    <span className="text-[11px] text-slate-400">
                      Deploy sovereign roles, wire Caddy split-horizon TLS, and enroll workstations.
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onTryOpenWorkOs?.()
                  }}
                  className="flex flex-col items-start gap-1 rounded-2xl border border-sky-400/30 bg-white/[0.03] p-3.5 text-left transition hover:border-sky-400/60 hover:bg-sky-500/10"
                >
                  <span className="font-mono text-[10px] text-sky-300">01 · AITHERIDENTITY TRUST</span>
                  <span className="text-xs font-semibold text-white">Enterprise SSO, IAM &amp; Audit</span>
                  <span className="text-[11px] text-slate-400">
                    Inspect OIDC, SAML, RBAC/FGA policies, and tamper-evident awdit logs.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onTryOpenCrm?.()
                  }}
                  className="flex flex-col items-start gap-1 rounded-2xl border border-sky-400/30 bg-white/[0.03] p-3.5 text-left transition hover:border-sky-400/60 hover:bg-sky-500/10"
                >
                  <span className="font-mono text-[10px] text-sky-300">02 · SALESCOMPEL CRM</span>
                  <span className="text-xs font-semibold text-white">Deals Pipeline &amp; Proposals</span>
                  <span className="text-[11px] text-slate-400">
                    Manage active enterprise pipeline and draft AitherOne deal proposals in-OS.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onTryOpenBackends?.()
                  }}
                  className="flex flex-col items-start gap-1 rounded-2xl border border-amber-400/30 bg-white/[0.03] p-3.5 text-left transition hover:border-amber-400/60 hover:bg-amber-500/10"
                >
                  <span className="font-mono text-[10px] text-amber-300">03 · $0 LOCAL AI ROUTER</span>
                  <span className="text-xs font-semibold text-white">AitherZeal &amp; Fusion Policy</span>
                  <span className="text-[11px] text-slate-400">
                    Switch between $0 sovereign local, hybrid fusion, and cloud compute.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onTryToggleXr?.()
                  }}
                  className="flex flex-col items-start gap-1 rounded-2xl border border-violet-400/30 bg-white/[0.03] p-3.5 text-left transition hover:border-violet-400/60 hover:bg-violet-500/10"
                >
                  <span className="font-mono text-[10px] text-violet-300">04 · SPATIAL WORKSPACE</span>
                  <span className="text-xs font-semibold text-white">XR Command Deck &amp; A2UI</span>
                  <span className="text-[11px] text-slate-400">
                    Open 70° FOV window arc and live A2UI v0.9 app projection.
                  </span>
                </button>
              </div>
            </div>
          )}

          {tab === 'tour' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-400/25 bg-sky-500/8 px-4 py-3">
                <div>
                  <div className="text-xs font-semibold text-white">{meta.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-300">{meta.subtitle}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      onTryVoice()
                    }}
                    className="flex items-center gap-1 rounded-xl border border-sky-400/40 bg-sky-500/20 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-sky-200 hover:bg-sky-500/30"
                  >
                    <Mic className="h-3 w-3" />
                    <span>Test Voice</span>
                  </button>
                  {activeOsTier !== 'hearth' && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose()
                        onTryOpenAgents()
                      }}
                      className="rounded-xl border border-white/[0.12] bg-white/[0.05] px-2.5 py-1.5 font-mono text-[10px] text-slate-200 hover:bg-white/[0.10]"
                    >
                      Agents Live
                    </button>
                  )}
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
                          ? 'border-sky-400/35 bg-sky-500/[0.07]'
                          : 'border-white/[0.08] bg-black/35'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.10] bg-white/[0.04]">
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 text-sky-400" />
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

          {tab === 'download' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['linux', 'macos', 'windows', 'docker'] as TargetOs[]).map((os) => (
                  <button
                    key={os}
                    type="button"
                    onClick={() => setTargetOs(os)}
                    className={`rounded-xl border px-3 py-1.5 font-mono text-xs capitalize transition ${
                      targetOs === os
                        ? 'border-sky-400/60 bg-sky-500/15 font-semibold text-white'
                        : 'border-white/[0.08] bg-black/40 text-slate-400 hover:text-white'
                    }`}
                  >
                    {os === 'macos' ? 'macOS' : os === 'docker' ? 'Docker' : os}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl border border-white/[0.10] bg-black/50 p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-sky-300">
                    One-Line Self-Service Install ({targetOs})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyText('quick_cmd', quickInstallCmd)}
                      className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-950"
                      style={{ backgroundColor: accentHex }}
                    >
                      {copiedId === 'quick_cmd' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === 'quick_cmd' ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={downloadBootstrapScript}
                      className="flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/[0.12]"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download Script</span>
                    </button>
                  </div>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-white/[0.06] bg-[#04070D] p-3 font-mono text-[11.5px] text-sky-200">
                  {quickInstallCmd}
                </pre>
              </div>
            </div>
          )}

          {tab === 'occupysaas' && activeOsTier === 'uprizeos' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-sky-400/30 bg-sky-500/[0.08] p-3.5">
                <div className="text-xs font-semibold text-white">
                  OccupySaaS Business Workspace — <span className="font-mono text-sky-300">ws_occupysaas</span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                  Authenticate locally via RFC 8628 device flow (no raw tokens pasted into shell history) and install the 10-Headed Hydra Suite.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    GitHub Handle (optional)
                  </label>
                  <input
                    value={profile.github}
                    onChange={(e) => saveProfile({ ...profile, github: e.target.value })}
                    placeholder="@your-github-handle"
                    className="w-full rounded-xl border border-white/[0.10] bg-black/50 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-600 focus:border-sky-400/50 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    Primary Track
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {([
                      ['core', 'Hydra Core'],
                      ['zeroauthy', 'ZeroAuthy'],
                      ['salescompel', 'SalesCompel'],
                      ['agents', 'Agent Packs'],
                    ] as const).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => saveProfile({ ...profile, track: id })}
                        className={`rounded-xl border px-2.5 py-1.5 font-mono text-[10.5px] transition ${
                          profile.track === id
                            ? 'border-sky-400/60 bg-sky-500/15 font-semibold text-white'
                            : 'border-white/[0.08] bg-black/40 text-slate-400 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.10] bg-black/50 p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-sky-300">
                    1-Command Bootstrap + Device Flow Sign-In
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText('occ_cmd', occupysaasConnectCmd)}
                    className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-950"
                    style={{ backgroundColor: accentHex }}
                  >
                    {copiedId === 'occ_cmd' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedId === 'occ_cmd' ? 'Copied' : 'Copy Command'}</span>
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-white/[0.06] bg-[#04070D] p-3 font-mono text-[11px] leading-relaxed text-sky-200">
                  {occupysaasConnectCmd}
                </pre>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <a
                  href="https://www.openaw.org/#w=ws_occupysaas"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-2xl border border-sky-400/35 bg-sky-500/10 px-3.5 py-2.5 text-xs font-medium text-white hover:border-sky-400/60 hover:bg-sky-500/20"
                >
                  <span>Open ws_occupysaas on openAW</span>
                  <ExternalLink className="h-3.5 w-3.5 text-sky-300" />
                </a>
                <a
                  href="https://github.com/occupysaas"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-2xl border border-white/[0.10] bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-white hover:border-sky-400/50 hover:bg-sky-500/10"
                >
                  <span>github.com/occupysaas</span>
                  <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
                </a>
              </div>
            </div>
          )}

          {tab === 'controls' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 rounded-2xl border border-white/[0.08] bg-black/35 p-3.5">
                <div className="mb-2 font-mono text-[10px] font-semibold uppercase text-sky-300">
                  Keyboard + Voice (Desktop)
                </div>
                {[
                  ['Alt + V', 'Push-to-talk voice command or app generator'],
                  ['Alt + Space / Q', 'Open Concentric 2-Tier Radial Quick Menu'],
                  ['Alt + R', 'Open 3D Spatial Rolodex'],
                  ['Alt + C', 'Toggle Copilot Side Rail'],
                  ['Alt + 1..4', 'Switch Workspaces'],
                  ['F1 – F10', 'Trigger focused app buttons or ring actions'],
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
                  Touch &amp; Multi-Finger Gestures
                </div>
                {[
                  ['Tap Node', 'Open app, drill into sub-ring, or generate UI'],
                  ['3-Finger Down/Up', 'Minimize / Maximize active window'],
                  ['3-Finger Left/Right', 'Switch Workspaces'],
                  ['Right-Click Desktop', 'Open 2-Tier Radial Quick Menu'],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-2 border-b border-white/[0.05] py-1 text-[11px]">
                    <kbd className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] text-white">{k}</kbd>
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
